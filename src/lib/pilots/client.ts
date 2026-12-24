import { requestJson, type FetchResult } from '@/lib/http/fetchJson';
import type { PilotDangerResult } from '@/types';

/** zKillboard danger ratings for one batch of pilots (at most `PILOT_DANGER_BATCH`). */
export function fetchPilotDangerOnServer(
  characterIds: number[],
): Promise<FetchResult<PilotDangerResult>> {
  return requestJson<FetchResult<PilotDangerResult>>('POST', '/api/pilots/danger', {
    characterIds,
  });
}
