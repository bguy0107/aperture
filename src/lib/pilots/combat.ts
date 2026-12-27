import 'server-only';
import { eq, inArray } from 'drizzle-orm';
import { db } from '@/db/client';
import { universeCategory, universeGroup, universeSystem, universeType } from '@/db/schema';
import { recentKillmails } from '@/lib/integrations/zkb';
import type { PilotGroup } from '@/lib/pilots/groups';
import { cachedById, pacedZkbRequest } from '@/lib/pilots/zkbRequests';
import { apertureConfig } from '../../../aperture.config';

/** The ship flown most; `uses` counts one per killmail and pilot. The latest used wins a tie. */
export type TopShip = { typeId: number; name: string; uses: number };

export type PilotCombat = {
  topShip: TopShip | null;
  /** Recent wormhole-space kills and losses the pilot flew a ship in. */
  wormholeKillmails: number;
  /** ISO time of their latest kill anywhere, null when zKillboard has none. */
  lastKillAt: string | null;
};

export type GroupCombat = {
  topShip: TopShip | null;
  /** Recent wormhole-space kills and losses a member flew a ship in. */
  wormholeKillmails: number;
  /** Where most of `killmails` happened; `security` is the class label, such as `C3`. */
  topSystem: { name: string; security: string | null; killmails: number } | null;
  /** Recent kills and losses in any space, the oldest of them at `since`. */
  killmails: number;
  since: string | null;
};

/** What the combat routes answer. `slow` marks a failure that is worth asking again shortly. */
export type CombatResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; slow?: boolean };

const CAPSULE_GROUP_ID = 29;

const CACHE = {
  ttlMs: apertureConfig.PILOT_COMBAT_TTL_MS,
  max: apertureConfig.PILOT_COMBAT_CACHE_MAX,
};

/** Names of the type ids that are ships, or that the SDE doesn't know. Capsules are left out. */
async function shipNames(typeIds: number[]): Promise<Map<number, string>> {
  if (typeIds.length === 0) return new Map();
  const rows = await db
    .select({
      id: universeType.id,
      name: universeType.name,
      groupId: universeType.groupId,
      category: universeCategory.name,
    })
    .from(universeType)
    .innerJoin(universeGroup, eq(universeType.groupId, universeGroup.id))
    .innerJoin(universeCategory, eq(universeGroup.categoryId, universeCategory.id))
    .where(inArray(universeType.id, typeIds));
  const names = new Map(typeIds.map((id) => [id, `Unknown ship (${id})`]));
  for (const row of rows) {
    if (row.category === 'Ship' && row.groupId !== CAPSULE_GROUP_ID) names.set(row.id, row.name);
    else names.delete(row.id);
  }
  return names;
}

/** The most frequent value and its count. A tie goes to the value met first. */
function mostFrequent(values: number[]): { value: number; count: number } | null {
  const counts = new Map<number, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  let top: { value: number; count: number } | null = null;
  for (const [value, count] of counts) if (!top || count > top.count) top = { value, count };
  return top;
}

/** Tally the ships flown on killmails given newest first. */
async function shipUse(killmails: { shipTypeIds: number[] }[]) {
  const names = await shipNames([...new Set(killmails.flatMap((k) => k.shipTypeIds))]);
  const flown = killmails
    .map((k) => k.shipTypeIds.filter((id) => names.has(id)))
    .filter((ids) => ids.length > 0);
  const top = mostFrequent(flown.flat());
  return {
    topShip: top && { typeId: top.value, name: names.get(top.value)!, uses: top.count },
    wormholeKillmails: flown.length,
  };
}

/**
 * What a pilot flies in wormhole space and when they last killed anything, from
 * zKillboard's newest page of each. Throws the zKillboard client's errors.
 */
export const combatForPilot = cachedById(async (id): Promise<PilotCombat> => {
  const pilot = { type: 'character', id } as const;
  const [wormhole, kills] = await Promise.all([
    pacedZkbRequest(() => recentKillmails(pilot, 'w-space')),
    pacedZkbRequest(() => recentKillmails(pilot, 'kills')),
  ]);
  return { ...(await shipUse(wormhole)), lastKillAt: kills[0]?.time ?? null };
}, CACHE);

const groupCombat = (type: PilotGroup['kind']) =>
  cachedById(async (id): Promise<GroupCombat> => {
    const [wormhole, all] = await Promise.all([
      pacedZkbRequest(() => recentKillmails({ type, id }, 'w-space')),
      pacedZkbRequest(() => recentKillmails({ type, id }, 'all')),
    ]);
    const top = mostFrequent(all.map((k) => k.solarSystemId));
    const [system] = top
      ? await db
          .select({ name: universeSystem.name, security: universeSystem.security })
          .from(universeSystem)
          .where(eq(universeSystem.id, top.value))
      : [];
    return {
      ...(await shipUse(wormhole)),
      topSystem: top && {
        name: system?.name ?? `Unknown system (${top.value})`,
        security: system?.security ?? null,
        killmails: top.count,
      },
      killmails: all.length,
      since: all.at(-1)?.time ?? null,
    };
  }, CACHE);

/**
 * Where a whole corporation or alliance fights most and what it flies in
 * wormhole space, from zKillboard's newest page of each. Throws the zKillboard
 * client's errors.
 */
export const combatForGroup = {
  corporation: groupCombat('corporation'),
  alliance: groupCombat('alliance'),
};
