// @vitest-environment node
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { eq, inArray, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db, pool } from '@/db/client';
import {
  apMap,
  apMapEvent,
  apMapPilot,
  universeConstellation,
  universeRegion,
  universeSystem,
} from '@/db/schema';
import { addPilots, removePilots } from '@/lib/map/mutations/pilots';
import { addSystem, removeSystem } from '@/lib/map/mutations/systems';

/** Reported-pilot mutations against real Postgres, including the `pg_notify` size ceiling. */
const run = process.env.RUN_DB_TESTS === '1';

const REGION = 98079001;
const CONSTELLATION = 98079001;
const SYSTEM = 98079002;

describe.skipIf(!run)('reported pilots (real Postgres)', () => {
  let mapId = 0n;
  let mapSystemId = 0n;

  beforeAll(async () => {
    await migrate(db, { migrationsFolder: 'src/db/migrations' });
    await cleanup();
    await db.insert(universeRegion).values({ id: REGION, name: 'Pilot Test Region' });
    await db
      .insert(universeConstellation)
      .values({ id: CONSTELLATION, regionId: REGION, name: 'Pilot Test Const' });
    await db
      .insert(universeSystem)
      .values({ id: SYSTEM, constellationId: CONSTELLATION, name: 'J790001', security: 'C4' });
    const [map] = await db
      .insert(apMap)
      .values({ name: 'pilot-test', scope: 'wh', type: 'private' })
      .returning({ id: apMap.id });
    mapId = map!.id;
    mapSystemId = await place();
  });

  afterAll(async () => {
    await cleanup();
    await pool.end();
  });

  async function place() {
    const result = await addSystem({
      mapId,
      systemId: SYSTEM,
      positionX: 0,
      positionY: 0,
      characterId: null,
    });
    if (!result.ok || result.data.kind !== 'system.added') throw new Error('Setup failed.');
    return BigInt(result.data.id);
  }

  async function cleanup() {
    const maps = await db.select({ id: apMap.id }).from(apMap).where(eq(apMap.name, 'pilot-test'));
    if (maps.length > 0) {
      const ids = maps.map((m) => m.id);
      await db.delete(apMapEvent).where(inArray(apMapEvent.mapId, ids));
      await db.delete(apMap).where(inArray(apMap.id, ids));
    }
    await db.delete(universeSystem).where(eq(universeSystem.id, SYSTEM));
    await db.delete(universeConstellation).where(eq(universeConstellation.id, CONSTELLATION));
    await db.delete(universeRegion).where(eq(universeRegion.id, REGION));
  }

  const count = () => db.$count(apMapPilot, eq(apMapPilot.mapId, mapId));
  // The longest name EVE allows.
  const pilots = Array.from({ length: 1000 }, (_, i) => ({
    characterId: 2_100_000_000 + i,
    name: `${i}`.padEnd(37, 'x'),
  }));

  it('adds a full-size list, skips repeats, and clears it again', async () => {
    const add = () => addPilots({ mapId, mapSystemId, characterId: null, pilots });
    const first = await add();
    if (!first.ok) throw new Error(first.error);
    const added = first.data.flatMap((e) => (e.kind === 'pilot.added' ? e.pilots : []));
    expect(added).toHaveLength(1000);
    expect(await count()).toBe(1000);
    expect(await add()).toEqual({ ok: true, data: [] });

    const pilotIds = added.map((p) => BigInt(p.id));
    expect(await removePilots({ mapId: mapId + 1n, characterId: null, pilotIds })).toEqual({
      ok: true,
      data: [],
    });
    const removed = await removePilots({ mapId, characterId: null, pilotIds });
    expect(removed.ok && removed.data.length).toBeGreaterThan(1);
    expect(await count()).toBe(0);
    const [{ largest }] = (
      await db.execute<{ largest: number }>(
        sql`select max(octet_length(payload::text))::int as largest from ap_map_event where map_id = ${mapId}`,
      )
    ).rows as [{ largest: number }];
    expect(largest).toBeLessThan(7000);
  });

  it('drops the list with its system, and refuses to add to a removed one', async () => {
    const some = { mapId, mapSystemId, characterId: null, pilots: pilots.slice(0, 2) };
    await addPilots(some);
    expect((await removeSystem({ mapId, mapSystemId, characterId: null })).ok).toBe(true);
    expect(await count()).toBe(0);
    expect(await addPilots(some)).toEqual({ ok: false, error: 'System not found on map.' });
  });
});
