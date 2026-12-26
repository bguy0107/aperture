import type { PilotAffiliation, PilotMatch } from '@/types';

/** Two or more pilots of one alliance, or of one corporation outside any alliance. */
export type PilotGroup = { id: number; kind: 'alliance' | 'corporation'; pilots: PilotMatch[] };

/** A list row: a group, or a pilot who shares their alliance or corporation with nobody listed. */
export type PilotRow = PilotGroup | PilotMatch;

/**
 * Group pilots by alliance, or by corporation for those in none, and rank the
 * rows: a group stands where its highest-ranked pilot would. Ties keep the
 * order of `pilots`. A pilot of unknown affiliation is never grouped.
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
    if (!affiliation) {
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
  return rows.map((row) => ('pilots' in row && row.pilots.length === 1 ? row.pilots[0]! : row));
}
