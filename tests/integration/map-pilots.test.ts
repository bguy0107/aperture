// @vitest-environment node
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { eq, inArray, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db, pool } from '@/db/client';
import {
  apMap,
  apMapEvent,
  apMapPilot,
  universeCategory,
  universeConstellation,
  universeGroup,
  universeRegion,
  universeSystem,
  universeType,
} from '@/db/schema';
import { addPilots, removePilots, setPilotShip } from '@/lib/map/mutations/pilots';
import { listShips } from '@/lib/eve/shipTypes';
import { addSystem, removeSystem } from '@/lib/map/mutations/systems';

/** Reported-pilot mutations against real Postgres, including the `pg_notify` size ceiling. */
const run = process.env.RUN_DB_TESTS === '1';

const REGION = 98079001;
const CONSTELLATION = 98079001;
const SYSTEM = 98079002;
// The Ship category is shared with the other suites, so it is left in place.
const SHIP_CATEGORY = 6;
const MODULE_CATEGORY = 98079003;
const HULL = 98079004;
const UNPUBLISHED_HULL = 98079005;
const MODULE = 98079006;
const TYPES = [HULL, UNPUBLISHED_HULL, MODULE];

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
    await db
      .insert(universeCategory)
      .values([
        { id: SHIP_CATEGORY, name: 'Ship' },
        { id: MODULE_CATEGORY, name: 'Pilot Test Module' },
      ])
      .onConflictDoNothing();
    await db.insert(universeGroup).values([
      { id: HULL, categoryId: SHIP_CATEGORY, name: 'Pilot Test Hulls' },
      { id: MODULE, categoryId: MODULE_CATEGORY, name: 'Pilot Test Modules' },
    ]);
    await db.insert(universeType).values([
      { id: HULL, groupId: HULL, name: 'Pilot Test Hull', published: true },
      { id: UNPUBLISHED_HULL, groupId: HULL, name: 'Pilot Test Old Hull', published: false },
      { id: MODULE, groupId: MODULE, name: 'Pilot Test Module', published: true },
    ]);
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
    await db.delete(universeType).where(inArray(universeType.id, TYPES));
    await db.delete(universeGroup).where(inArray(universeGroup.id, [HULL, MODULE]));
    await db.delete(universeCategory).where(eq(universeCategory.id, MODULE_CATEGORY));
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

  it('sets a ship on one pilot, and refuses anything that is not a ship', async () => {
    const result = await addPilots({
      mapId,
      mapSystemId,
      characterId: null,
      pilots: pilots.slice(0, 2),
    });
    if (!result.ok || result.data[0]?.kind !== 'pilot.added') throw new Error('Setup failed.');
    const [first, second] = result.data[0].pilots.map((p) => BigInt(p.id)) as [bigint, bigint];
    const set = (shipTypeId: number | null, pilotIds = [first], map = mapId) =>
      setPilotShip({ mapId: map, characterId: null, pilotIds, shipTypeId });
    const stored = async () =>
      (
        await db
          .select({ ship: apMapPilot.shipTypeId })
          .from(apMapPilot)
          .where(eq(apMapPilot.mapId, mapId))
          .orderBy(apMapPilot.id)
      ).map((row) => row.ship);

    const ships = (await listShips()).map((s) => s.typeId);
    expect(ships).toContain(HULL);
    expect(ships).not.toContain(UNPUBLISHED_HULL);
    expect(ships).not.toContain(MODULE);
    for (const typeId of [UNPUBLISHED_HULL, MODULE, 1]) {
      expect(await set(typeId)).toEqual({ ok: false, error: 'That is not an EVE ship.' });
    }
    expect((await set(HULL, [first, second])).ok).toBe(false);
    expect(await set(HULL, [first], mapId + 1n)).toEqual({ ok: true, data: [] });
    expect(await stored()).toEqual([null, null]);

    expect(await set(HULL)).toMatchObject({
      ok: true,
      data: [{ kind: 'pilot.updated', ids: [`${first}`], shipName: 'Pilot Test Hull' }],
    });
    expect(await stored()).toEqual([HULL, null]);
    expect(await set(HULL)).toEqual({ ok: true, data: [] });
    expect(await set(null)).toMatchObject({ ok: true, data: [{ shipName: null }] });
    expect(await stored()).toEqual([null, null]);
    await removePilots({ mapId, characterId: null, pilotIds: [first, second] });
  });

  it('drops the list with its system, and refuses to add to a removed one', async () => {
    const some = { mapId, mapSystemId, characterId: null, pilots: pilots.slice(0, 2) };
    await addPilots(some);
    expect((await removeSystem({ mapId, mapSystemId, characterId: null })).ok).toBe(true);
    expect(await count()).toBe(0);
    expect(await addPilots(some)).toEqual({ ok: false, error: 'System not found on map.' });
  });
});
