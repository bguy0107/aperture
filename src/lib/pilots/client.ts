import { requestJson, type FetchResult } from '@/lib/http/fetchJson';
import type { PilotDangerResult, PilotLookupResult } from '@/types';

/** Resolve a pasted chat member list to pilots. Error toasts live in `requestJson`. */
export function lookUpPilotsOnServer(text: string): Promise<FetchResult<PilotLookupResult>> {
  return requestJson<FetchResult<PilotLookupResult>>('POST', '/api/pilots/lookup', { text });
}

/** zKillboard danger ratings for one batch of pilots (at most `PILOT_DANGER_BATCH`). */
export function fetchPilotDangerOnServer(
  characterIds: number[],
): Promise<FetchResult<PilotDangerResult>> {
  return requestJson<FetchResult<PilotDangerResult>>('POST', '/api/pilots/danger', {
    characterIds,
  });
}
