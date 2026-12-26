import type { PilotAffiliation, PilotMatch } from '@/types';

/** Two or more pilots of one alliance, or of one player corporation outside any alliance. */
export type PilotGroup = { id: number; kind: 'alliance' | 'corporation'; pilots: PilotMatch[] };

/** A list row: a group, or a pilot who belongs to none. */
export type PilotRow = PilotGroup | PilotMatch;

/** CCP reserves this id range for NPC corporations, whose members have no real tie. */
const isNpcCorporation = (id: number) => id >= 1_000_000 && id < 2_000_000;

/**
 * Group pilots by alliance, or by corporation for those in none. Groups come
 * first, ranked by their highest-ranked pilot, then single pilots by rank. Ties
 * keep the order of `pilots`. A pilot of an NPC corporation or of unknown affiliation is
 * never grouped.
 */
export function groupPilots(
  pilots: PilotMatch[],
  affiliations: Record<number, PilotAffiliation | null>,
  rank: (pilot: PilotMatch) => number,
): PilotRow[] {
  const ranked = [...pilots].sort((a, b) => rank(b) - rank(a));
  const groups = new Map<number, PilotGroup>();
  // In ranked order, so each group is met first at its highest-ranked pilot.
  const rows: PilotRow[] = [];
  for (const pilot of ranked) {
    const affiliation = affiliations[pilot.characterId];
    if (
      !affiliation ||
      (affiliation.allianceId === null && isNpcCorporation(affiliation.corporationId))
    ) {
      rows.push(pilot);
      continue;
    }
    const id = affiliation.allianceId ?? affiliation.corporationId;
    const group = groups.get(id);
    if (group) {
      group.pilots.push(pilot);
      continue;
    }
    const created: PilotGroup = {
      id,
      kind: affiliation.allianceId === null ? 'corporation' : 'alliance',
      pilots: [pilot],
    };
    groups.set(id, created);
    rows.push(created);
  }
  const isShared = (row: PilotRow) => 'pilots' in row && row.pilots.length > 1;
  const singles = rows
    .filter((row) => !isShared(row))
    .map((row) => ('pilots' in row ? row.pilots[0]! : row));
  return [...rows.filter(isShared), ...singles];
}
