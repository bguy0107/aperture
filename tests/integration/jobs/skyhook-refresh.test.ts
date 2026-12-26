// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { eq, inArray } from 'drizzle-orm';
import type { JobHelpers } from 'graphile-worker';
import { db, pool } from '@/db/client';
import {
  apJobRun,
  universeConstellation,
  universePlanet,
  universeRaidableSkyhook,
  universeRegion,
  universeStargateEdge,
  universeSystem,
} from '@/db/schema';

vi.mock('@/lib/esi/client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/esi/client')>();
  return { ...actual, esiCall: vi.fn() };
});

import { esiCall } from '@/lib/esi/client';
import { skyhookRefresh } from '@/lib/jobs/tasks/skyhookRefresh';
import { skyhooksNear } from '@/lib/map/skyhooks';

const run = process.env.RUN_DB_TESTS === '1';
const HELPERS = {} as unknown as JobHelpers;
const mockedEsiCall = vi.mocked(esiCall);

// A line of gates A - B - C, with D unconnected.
const AREA = 98214001;
const [A, B, C, D] = [98214001, 98214002, 98214003, 98214004];
const SYSTEMS = [A, B, C, D];
const UNKNOWN = 98214009;
const planetOf = (systemId: number) => systemId + 1000;

const at = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();

function hook(systemId: number, from: number, until: number) {
  return {
    planet_id: planetOf(systemId),
    solar_system_id: systemId,
    theft_vulnerability: { start: at(from), end: at(until) },
  };
}

function serve(skyhooks: ReturnType<typeof hook>[], failPlanets: number[] = []) {
  mockedEsiCall.mockImplementation(async (opKey, opts) => {
    if (opKey === 'getRaidableSkyhooks') return { skyhooks };
    const id = Number(opts.pathParams!.planet_id);
    if (failPlanets.includes(id)) throw new Error('planet lookup failed');
    return { planet_id: id, system_id: id - 1000, name: `Planet ${id}`, type_id: 2015 };
  });
}

const planetCalls = () =>
  mockedEsiCall.mock.calls.filter(([opKey]) => opKey === 'getUniversePlanet').length;

async function cleanup() {
  await db.delete(apJobRun).where(eq(apJobRun.name, 'skyhook-refresh'));
  await db.delete(universeStargateEdge).where(inArray(universeStargateEdge.fromSystemId, SYSTEMS));
  await db.delete(universeSystem).where(inArray(universeSystem.id, SYSTEMS));
  await db.delete(universeConstellation).where(eq(universeConstellation.id, AREA));
  await db.delete(universeRegion).where(eq(universeRegion.id, AREA));
}

describe.skipIf(!run)('skyhook-refresh (real Postgres)', () => {
  beforeAll(async () => {
    await migrate(db, { migrationsFolder: 'src/db/migrations' });
    await cleanup();
    await db.insert(universeRegion).values({ id: AREA, name: 'Hook Region' });
    await db
      .insert(universeConstellation)
      .values({ id: AREA, regionId: AREA, name: 'Hook Constellation' });
    await db.insert(universeSystem).values(
      SYSTEMS.map((id) => ({ id, constellationId: AREA, name: `Hook ${id}`, security: '0.0' })),
    );
    await db.insert(universeStargateEdge).values([
      { fromSystemId: A, toSystemId: B },
      { fromSystemId: B, toSystemId: C },
    ]);
  });

  beforeEach(async () => {
    mockedEsiCall.mockReset();
    await db.delete(apJobRun).where(eq(apJobRun.name, 'skyhook-refresh'));
    await db.delete(universeRaidableSkyhook);
    await db.delete(universePlanet).where(inArray(universePlanet.systemId, SYSTEMS));
  });

  afterAll(async () => {
    await cleanup();
    await pool.end();
  });

  it('replaces the snapshot, skips unknown systems, and looks each planet up once', async () => {
    serve([hook(A, -10, 50), hook(UNKNOWN, 5, 65)]);
    await skyhookRefresh.run(null, HELPERS);
    expect(planetCalls()).toBe(1);

    serve([hook(A, -10, 50), hook(B, 30, 90)]);
    await skyhookRefresh.run(null, HELPERS);
    const rows = await db.select().from(universeRaidableSkyhook);
    expect(rows.map((r) => r.systemId).sort()).toEqual([A, B]);
    // Only B's planet is new; A's is already stored.
    expect(planetCalls()).toBe(2);

    serve([]);
    await skyhookRefresh.run(null, HELPERS);
    expect(await db.select().from(universeRaidableSkyhook)).toEqual([]);
  });

  it('keeps the skyhook when its planet lookup fails, and tries again next run', async () => {
    serve([hook(A, -10, 50)], [planetOf(A)]);
    await skyhookRefresh.run(null, HELPERS);
    const before = await skyhooksNear(A, 0);
    expect(before.skyhooks).toMatchObject([{ systemName: `Hook ${A}`, planetName: null }]);

    serve([hook(A, -10, 50)]);
    await skyhookRefresh.run(null, HELPERS);
    const after = await skyhooksNear(A, 0);
    expect(after.skyhooks).toMatchObject([
      { planetName: `Planet ${planetOf(A)}`, planetTypeId: 2015 },
    ]);
  });

  it('lists skyhooks in range by gate jumps, soonest first, without closed windows', async () => {
    expect((await skyhooksNear(A, 5)).refreshedAt).toBeNull();

    serve([hook(A, -70, -10), hook(B, 60, 120), hook(C, -10, 50), hook(D, -10, 50)]);
    await skyhookRefresh.run(null, HELPERS);

    const near = await skyhooksNear(A, 2);
    expect(near.skyhooks.map((s) => [s.systemId, s.jumps])).toEqual([
      [C, 2],
      [B, 1],
    ]);
    expect(near.refreshedAt).not.toBeNull();
    expect((await skyhooksNear(A, 1)).skyhooks.map((s) => s.systemId)).toEqual([B]);
  });
});
