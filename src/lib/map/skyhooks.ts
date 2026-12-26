import 'server-only';
import { and, desc, eq, gt, inArray } from 'drizzle-orm';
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

/** Far enough back to find the last good run across a long outage. */
const LAST_RUN_LOOKBACK_MS = 24 * 60 * 60 * 1000;

/** Skyhooks within `maxJumps` gate jumps of a system whose theft window has not closed. */
export async function skyhooksNear(systemId: number, maxJumps: number): Promise<NearbySkyhooks> {
  const [{ adjacency }, refreshedAt] = await Promise.all([getGateGraph(), lastRefresh()]);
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
  return { skyhooks, refreshedAt };
}

async function lastRefresh(): Promise<string | null> {
  const [run] = await db
    .select({ startedAt: apJobRun.startedAt })
    .from(apJobRun)
    .where(
      and(
        eq(apJobRun.name, 'skyhook-refresh'),
        eq(apJobRun.success, true),
        gt(apJobRun.startedAt, new Date(Date.now() - LAST_RUN_LOOKBACK_MS)),
      ),
    )
    .orderBy(desc(apJobRun.startedAt))
    .limit(1);
  return run?.startedAt.toISOString() ?? null;
}
