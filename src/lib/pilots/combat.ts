import 'server-only';
import { eq, inArray } from 'drizzle-orm';
import { db } from '@/db/client';
import { universeCategory, universeGroup, universeType } from '@/db/schema';
import { characterKillmails } from '@/lib/integrations/zkb';
import { cachedByCharacter, pacedZkbRequest } from '@/lib/pilots/zkbRequests';
import { apertureConfig } from '../../../aperture.config';

export type PilotCombat = {
  /** The ship flown on most of the counted killmails; the latest used wins a tie. */
  topShip: { typeId: number; name: string; killmails: number } | null;
  /** Recent wormhole-space kills and losses the pilot flew a ship in. */
  wormholeKillmails: number;
  /** ISO time of their latest kill anywhere, null when zKillboard has none. */
  lastKillAt: string | null;
};

const CAPSULE_GROUP_ID = 29;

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

/**
 * What a pilot flies in wormhole space and when they last killed anything, from
 * zKillboard's newest page of each. Throws the zKillboard client's errors.
 */
export const combatForPilot = cachedByCharacter(
  async (characterId: number): Promise<PilotCombat> => {
    const [wormhole, kills] = await Promise.all([
      pacedZkbRequest(() => characterKillmails(characterId, 'w-space')),
      pacedZkbRequest(() => characterKillmails(characterId, 'kills')),
    ]);

    const flown = wormhole.flatMap((k) => (k.shipTypeId === null ? [] : [k.shipTypeId]));
    const names = await shipNames([...new Set(flown)]);
    const counts = new Map<number, number>();
    for (const id of flown) if (names.has(id)) counts.set(id, (counts.get(id) ?? 0) + 1);

    let topShip: PilotCombat['topShip'] = null;
    let wormholeKillmails = 0;
    // Newest first, so a tie stays with the ship used most recently.
    for (const [typeId, killmails] of counts) {
      wormholeKillmails += killmails;
      if (!topShip || killmails > topShip.killmails) {
        topShip = { typeId, name: names.get(typeId)!, killmails };
      }
    }
    return { topShip, wormholeKillmails, lastKillAt: kills[0]?.time ?? null };
  },
  { ttlMs: apertureConfig.PILOT_COMBAT_TTL_MS, max: apertureConfig.PILOT_COMBAT_CACHE_MAX },
);
