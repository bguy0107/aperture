## client.ts

**Purpose:** Browser-side fetch wrapper for the pilot lookup route.
**File:** `src/lib/pilots/client.ts`

---

### lookUpPilotsOnServer(text: string): Promise<FetchResult<PilotLookupResult>>
Posts the raw pasted list to `/api/pilots/lookup`. Failures come back as `{ ok: false, error }` and are toasted by `requestJson`.
