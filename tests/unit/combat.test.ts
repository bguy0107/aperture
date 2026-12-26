// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { combatForGroup, combatForPilot } from '@/lib/pilots/combat';

const mocks = vi.hoisted(() => ({ killmails: vi.fn(), types: [] as unknown[], systems: [] as unknown[] }));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/integrations/zkb', async (original) => ({
  ...(await original<object>()),
  recentKillmails: mocks.killmails,
}));
vi.mock('@/db/client', () => {
  // Only the ship lookup joins.
  const ships = { innerJoin: () => ships, where: async () => mocks.types };
  const from = () => ({ ...ships, where: async () => mocks.systems });
  return { db: { select: () => ({ from }) } };
});

const LOKI = 29990;
const SABRE = 22456;
const CAPSULE = 670;
const ASTRAHUS = 35832;
const ship = (id: number, name: string) => ({ id, name, groupId: 1, category: 'Ship' });

/** Serve `wormhole` ships, newest first, and kill times for any space. */
function serve(wormhole: (number | null)[], kills: string[] = []) {
  mocks.killmails.mockImplementation(async (_entity: unknown, scope: string) =>
    scope === 'w-space'
      ? wormhole.map((shipTypeId) => ({
          time: '2026-12-01T00:00:00Z',
          shipTypeIds: shipTypeId === null ? [] : [shipTypeId],
        }))
      : kills.map((time) => ({ time, shipTypeIds: [SABRE] })),
  );
}

describe('combatForPilot', () => {
  beforeEach(() => {
    mocks.killmails.mockReset();
    mocks.types = [
      ship(LOKI, 'Loki'),
      ship(SABRE, 'Sabre'),
      { id: CAPSULE, name: 'Capsule', groupId: 29, category: 'Ship' },
      { id: ASTRAHUS, name: 'Astrahus', groupId: 1657, category: 'Structure' },
    ];
  });

  it('picks the most flown ship, leaving out capsules and structures, and the newest kill', async () => {
    serve(
      [CAPSULE, SABRE, CAPSULE, LOKI, CAPSULE, LOKI, ASTRAHUS, null],
      ['2026-12-20T10:00:00Z', '2026-12-01T10:00:00Z'],
    );
    expect(await combatForPilot(1)).toEqual({
      topShip: { typeId: LOKI, name: 'Loki', uses: 2 },
      wormholeKillmails: 3,
      lastKillAt: '2026-12-20T10:00:00Z',
    });
  });

  it('gives a tie to the ship used most recently', async () => {
    serve([SABRE, LOKI]);
    expect((await combatForPilot(2)).topShip!.name).toBe('Sabre');
  });

  it('keeps an empty record, but not a failure', async () => {
    mocks.killmails.mockRejectedValue(new Error('timeout'));
    await expect(combatForPilot(3)).rejects.toThrow('timeout');
    serve([]);
    const empty = { topShip: null, wormholeKillmails: 0, lastKillAt: null };
    expect(await combatForPilot(3)).toEqual(empty);
    mocks.killmails.mockClear();
    expect(await combatForPilot(3)).toEqual(empty);
    expect(mocks.killmails).not.toHaveBeenCalled();
  });
});

describe('combatForGroup', () => {
  it('counts every member’s ship, and names the busiest system of all kills and losses', async () => {
    mocks.types = [ship(LOKI, 'Loki'), ship(SABRE, 'Sabre')];
    mocks.systems = [{ name: 'J123456', security: 'C5' }];
    mocks.killmails.mockImplementation(async (entity: { type: string }, scope: string) => {
      expect(entity).toEqual({ type: 'alliance', id: 99 });
      return scope === 'w-space'
        ? [{ shipTypeIds: [LOKI] }, { shipTypeIds: [SABRE, SABRE, LOKI] }, { shipTypeIds: [SABRE] }]
        : [
            { time: '2026-12-03T00:00:00Z', solarSystemId: 1, shipTypeIds: [] },
            { time: '2026-12-02T00:00:00Z', solarSystemId: 2, shipTypeIds: [] },
            { time: '2026-12-01T00:00:00Z', solarSystemId: 2, shipTypeIds: [] },
          ];
    });
    expect(await combatForGroup.alliance(99)).toEqual({
      topShip: { typeId: SABRE, name: 'Sabre', uses: 3 },
      wormholeKillmails: 3,
      topSystem: { name: 'J123456', security: 'C5', killmails: 2 },
      killmails: 3,
      since: '2026-12-01T00:00:00Z',
    });
  });
});
