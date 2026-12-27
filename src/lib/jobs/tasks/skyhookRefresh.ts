import { and, eq, inArray, isNull } from 'drizzle-orm';
import { db } from '@/db/client';
import {
  apMap,
  apMapSystem,
  universePlanet,
  universeRaidableSkyhook,
  universeSystem,
} from '@/db/schema';
import { esiCall } from '@/lib/esi/client';
import {
  raidableSkyhooksSchema,
  universePlanetSchema,
  type EsiUniversePlanet,
} from '@/lib/esi/decoders';
import { withInstrumentation } from '../withInstrumentation';
import type { JobModule } from '../registry';

const NAME = 'skyhook-refresh';

/** Planet lookups in flight at once. */
const PLANET_CONCURRENCY = 5;

type RefreshNotes =
  | { skipped: true }
  | { fetched: number; stored: number; planetsAdded: number; planetsMissing: number };

async function refresh(payload: unknown): Promise<RefreshNotes> {
  // graphile-worker adds `_cron` to scheduled runs; a requested run always refreshes.
  const scheduled = typeof payload === 'object' && payload !== null && '_cron' in payload;
  if (scheduled && !(await anyNullSecOnMaps())) return { skipped: true };

  const { skyhooks } = await esiCall('getRaidableSkyhooks', { schema: raidableSkyhooksSchema });

  const systemIds = [...new Set(skyhooks.map((s) => s.solar_system_id))];
  const known = systemIds.length
    ? await db
        .select({ id: universeSystem.id })
        .from(universeSystem)
        .where(inArray(universeSystem.id, systemIds))
    : [];
  const knownIds = new Set(known.map((s) => s.id));

  const byPlanet = new Map(
    skyhooks
      .filter((s) => knownIds.has(s.solar_system_id))
      .map((s) => [
        s.planet_id,
        {
          planetId: s.planet_id,
          systemId: s.solar_system_id,
          raidableFrom: new Date(s.theft_vulnerability.start),
          raidableUntil: new Date(s.theft_vulnerability.end),
        },
      ]),
  );
  const rows = [...byPlanet.values()];

  await db.transaction(async (tx) => {
    await tx.delete(universeRaidableSkyhook);
    if (rows.length > 0) await tx.insert(universeRaidableSkyhook).values(rows);
  });

  const planets = await addMissingPlanets(rows.map((r) => r.planetId));
  return { fetched: skyhooks.length, stored: rows.length, ...planets };
}

/** Whether any live map currently shows a null-sec system. */
async function anyNullSecOnMaps(): Promise<boolean> {
  const rows = await db
    .select({ id: apMapSystem.id })
    .from(apMapSystem)
    .innerJoin(apMap, eq(apMap.id, apMapSystem.mapId))
    .innerJoin(universeSystem, eq(universeSystem.id, apMapSystem.systemId))
    .where(
      and(eq(apMapSystem.visible, true), isNull(apMap.deletedAt), eq(universeSystem.security, '0.0')),
    )
    .limit(1);
  return rows.length > 0;
}

/** Best-effort: a planet whose lookup fails stays missing until the next run. */
async function addMissingPlanets(
  planetIds: number[],
): Promise<{ planetsAdded: number; planetsMissing: number }> {
  if (planetIds.length === 0) return { planetsAdded: 0, planetsMissing: 0 };
  const stored = await db
    .select({ id: universePlanet.id })
    .from(universePlanet)
    .where(inArray(universePlanet.id, planetIds));
  const storedIds = new Set(stored.map((p) => p.id));
  const missing = planetIds.filter((id) => !storedIds.has(id));

  const found: EsiUniversePlanet[] = [];
  for (let i = 0; i < missing.length; i += PLANET_CONCURRENCY) {
    const results = await Promise.allSettled(
      missing.slice(i, i + PLANET_CONCURRENCY).map((id) =>
        esiCall('getUniversePlanet', {
          schema: universePlanetSchema,
          pathParams: { planet_id: id },
        }),
      ),
    );
    const planets = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
    found.push(...planets);
    // A whole batch failing means ESI is struggling; leave the rest for later.
    if (planets.length === 0) break;
  }

  if (found.length > 0) {
    await db
      .insert(universePlanet)
      .values(
        found.map((p) => ({
          id: p.planet_id,
          systemId: p.system_id,
          name: p.name,
          typeId: p.type_id,
        })),
      )
      .onConflictDoNothing();
  }
  return { planetsAdded: found.length, planetsMissing: missing.length - found.length };
}

export const skyhookRefresh: JobModule = {
  name: NAME,
  cron: '0 */2 * * *',
  // A failed run is reported to whoever asked for it, and they can ask again.
  maxAttempts: 1,
  run: withInstrumentation(NAME, refresh),
};
