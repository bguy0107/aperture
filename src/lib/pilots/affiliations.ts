import 'server-only';
import { fetchAffiliations } from '@/lib/esi/affiliation';
import { cachedEntityNames, resolveStaleEntityNames } from '@/lib/eve/entityNames';

export type PilotAffiliation = { corporationId: number; allianceId: number | null };

export type PilotAffiliationsResult = {
  /** By character id. A pilot ESI reports nothing for is absent. */
  affiliations: Record<number, PilotAffiliation>;
  /** Corporation and alliance names by id. One that could not be resolved is absent. */
  names: Record<number, string>;
};

/** Each pilot's current corporation and alliance. Throws the underlying ESI error. */
export async function affiliationsForPilots(
  characterIds: number[],
): Promise<PilotAffiliationsResult> {
  const found = await fetchAffiliations(characterIds.map(BigInt));
  const affiliations: Record<number, PilotAffiliation> = {};
  const entityIds = new Set<number>();
  for (const [characterId, { corporationId, allianceId }] of found) {
    const affiliation = {
      corporationId: Number(corporationId),
      allianceId: allianceId === null ? null : Number(allianceId),
    };
    affiliations[Number(characterId)] = affiliation;
    entityIds.add(affiliation.corporationId);
    if (affiliation.allianceId !== null) entityIds.add(affiliation.allianceId);
  }

  await resolveStaleEntityNames([...entityIds]);
  const names = await cachedEntityNames([...entityIds]);
  return { affiliations, names: Object.fromEntries(names) };
}
