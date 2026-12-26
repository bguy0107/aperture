import { requestJson, type FetchResult } from '@/lib/http/fetchJson';
import type {
  GroupCombat,
  PilotAffiliationsResult,
  PilotCombat,
  PilotDangerResult,
  PilotGroup,
} from '@/types';

/** zKillboard danger ratings for one batch of pilots (at most `PILOT_DANGER_BATCH`). */
export function fetchPilotDangerOnServer(
  characterIds: number[],
): Promise<FetchResult<PilotDangerResult>> {
  return requestJson<FetchResult<PilotDangerResult>>('POST', '/api/pilots/danger', {
    characterIds,
  });
}

/** Corporation and alliance of up to `PILOT_AFFILIATION_BATCH` pilots. */
export function fetchPilotAffiliationsOnServer(
  characterIds: number[],
): Promise<FetchResult<PilotAffiliationsResult>> {
  return requestJson<FetchResult<PilotAffiliationsResult>>('POST', '/api/pilots/affiliations', {
    characterIds,
  });
}

/** Most used wormhole ship and last kill of one pilot. Shows no toast on failure. */
export function fetchPilotCombatOnServer(characterId: number): Promise<FetchResult<PilotCombat>> {
  return requestJson<FetchResult<PilotCombat>>(
    'GET',
    `/api/pilots/${characterId}/combat`,
    undefined,
    { quiet: true },
  );
}

/** Busiest system and most used wormhole ship of a corporation or alliance. Shows no toast on failure. */
export function fetchGroupCombatOnServer(
  kind: PilotGroup['kind'],
  id: number,
): Promise<FetchResult<GroupCombat>> {
  return requestJson<FetchResult<GroupCombat>>(
    'GET',
    `/api/pilots/groups/${kind}/${id}/combat`,
    undefined,
    { quiet: true },
  );
}
