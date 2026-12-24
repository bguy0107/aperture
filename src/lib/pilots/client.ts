import { requestJson, type FetchResult } from '@/lib/http/fetchJson';
import type { PilotLookupResult } from '@/types';

/** Resolve a pasted chat member list to pilots. Error toasts live in `requestJson`. */
export function lookUpPilotsOnServer(text: string): Promise<FetchResult<PilotLookupResult>> {
  return requestJson<FetchResult<PilotLookupResult>>('POST', '/api/pilots/lookup', { text });
}
