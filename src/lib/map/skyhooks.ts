import 'server-only';
import { and, desc, eq, gt, inArray, sql } from 'drizzle-orm';
import { apertureConfig } from '../../../aperture.config';
import { db } from '@/db/client';
import {
  apJobRun,
  universePlanet,
  universeRaidableSkyhook,
  universeSystem,
} from '@/db/schema';
import type { NearbySkyhook, NearbySkyhooks } from '@/types';
import { bfs } from './gateGraph';
import { getGateGraph } from './routePlanner';

const JOB_NAME = 'skyhook-refresh';
const WAIT_POLL_MS = 500;

/** Skyhooks within `maxJumps` gate jumps of a system whose theft window has not closed. */
export async function skyhooksNear(systemId: number, maxJumps: number): Promise<NearbySkyhooks> {
  const [{ adjacency }, lastSuccess, latest] = await Promise.all([
    getGateGraph(),
    latestRun(true),
    latestRun(),
  ]);
  const jumps = new Map([...bfs(adjacency, systemId)].filter(([, d]) => d <= maxJumps));

  const rows = await db
    .select({
      planetId: universeRaidableSkyhook.planetId,
      systemId: universeRaidableSkyhook.systemId,
      systemName: universeSystem.name,
      planetName: universePlanet.name,
      planetTypeId: universePlanet.typeId,
      raidableFrom: universeRaidableSkyhook.raidableFrom,
      raidableUntil: universeRaidableSkyhook.raidableUntil,
    })
    .from(universeRaidableSkyhook)
    .innerJoin(universeSystem, eq(universeSystem.id, universeRaidableSkyhook.systemId))
    .leftJoin(universePlanet, eq(universePlanet.id, universeRaidableSkyhook.planetId))
    .where(
      and(
        inArray(universeRaidableSkyhook.systemId, [...jumps.keys()]),
        gt(universeRaidableSkyhook.raidableUntil, new Date()),
      ),
    );

  const skyhooks: NearbySkyhook[] = rows.map((r) => ({
    ...r,
    jumps: jumps.get(r.systemId)!,
    raidableFrom: r.raidableFrom.toISOString(),
    raidableUntil: r.raidableUntil.toISOString(),
  }));
  skyhooks.sort((a, b) => a.raidableFrom.localeCompare(b.raidableFrom) || a.jumps - b.jumps);
  return {
    skyhooks,
    refreshedAt: lastSuccess?.startedAt.toISOString() ?? null,
    refreshAvailableAt: latest ? new Date(refreshAvailableAt(latest)).toISOString() : null,
  };
}

/** Outcome of a requested refresh; `pending` means it was still running when we stopped waiting. */
export type SkyhookRefreshOutcome = 'refreshed' | 'failed' | 'pending';

/**
 * Refresh the feed now and wait for it to finish. Everyone shares one cooldown,
 * inside which the latest refresh answers for this one and ESI is not called.
 */
export async function requestSkyhookRefresh(): Promise<SkyhookRefreshOutcome> {
  const latest = await latestRun();
  const reuse = latest !== null && Date.now() < refreshAvailableAt(latest);
  if (!reuse) {
    // The key folds clicks that land before the job starts into one run.
    await db.execute(
      sql`SELECT graphile_worker.add_job(
            ${JOB_NAME}, '{}'::json, job_key => ${JOB_NAME}, max_attempts => 1
          )`,
    );
  }

  const deadline = Date.now() + apertureConfig.SKYHOOK_REFRESH_WAIT_MS;
  for (;;) {
    const run = await latestRun();
    if (run?.endedAt && (reuse || run.id !== latest?.id)) {
      return run.success ? 'refreshed' : 'failed';
    }
    if (Date.now() >= deadline) return 'pending';
    await new Promise((resolve) => setTimeout(resolve, WAIT_POLL_MS));
  }
}

type RefreshRun = { id: bigint; startedAt: Date; endedAt: Date | null; success: boolean | null };

function refreshAvailableAt(run: RefreshRun): number {
  const wait =
    run.success === false
      ? apertureConfig.SKYHOOK_REFRESH_RETRY_MS
      : apertureConfig.SKYHOOK_REFRESH_COOLDOWN_MS;
  return run.startedAt.getTime() + wait;
}

/** The latest run that called ESI, or that succeeded in it. Scheduled runs that skipped don't count. */
async function latestRun(succeeded = false): Promise<RefreshRun | null> {
  const [run] = await db
    .select({
      id: apJobRun.id,
      startedAt: apJobRun.startedAt,
      endedAt: apJobRun.endedAt,
      success: apJobRun.success,
    })
    .from(apJobRun)
    .where(
      and(
        eq(apJobRun.name, JOB_NAME),
        sql`${apJobRun.notes} -> 'skipped' is null`,
        succeeded ? eq(apJobRun.success, true) : undefined,
      ),
    )
    .orderBy(desc(apJobRun.startedAt))
    .limit(1);
  return run ?? null;
}
