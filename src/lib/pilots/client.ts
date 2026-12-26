import { requestJson, type FetchResult } from '@/lib/http/fetchJson';
import type { PilotAffiliationsResult, PilotDangerResult } from '@/types';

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
