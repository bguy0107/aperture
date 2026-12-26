// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { combatForPilot } from '@/lib/pilots/combat';

const mocks = vi.hoisted(() => ({ killmails: vi.fn(), types: [] as unknown[] }));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/integrations/zkb', async (original) => ({
  ...(await original<object>()),
  characterKillmails: mocks.killmails,
}));
vi.mock('@/db/client', () => {
  const query = { from: () => query, innerJoin: () => query, where: async () => mocks.types };
  return { db: { select: () => query } };
});

const LOKI = 29990;
const SABRE = 22456;
const CAPSULE = 670;
const ASTRAHUS = 35832;
const ship = (id: number, name: string) => ({ id, name, groupId: 1, category: 'Ship' });

/** Serve `wormhole` ships, newest first, and kill times for any space. */
function serve(wormhole: (number | null)[], kills: string[] = []) {
  mocks.killmails.mockImplementation(async (_id: number, scope: string) =>
    scope === 'w-space'
      ? wormhole.map((shipTypeId) => ({ time: '2026-12-01T00:00:00Z', shipTypeId }))
      : kills.map((time) => ({ time, shipTypeId: SABRE })),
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
      topShip: { typeId: LOKI, name: 'Loki', killmails: 2 },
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
