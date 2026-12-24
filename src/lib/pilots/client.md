## client.ts

**Purpose:** Browser-side fetch wrappers for the pilot lookup and danger routes.
**File:** `src/lib/pilots/client.ts`

---

### lookUpPilotsOnServer(text: string): Promise<FetchResult<PilotLookupResult>>
Posts the raw pasted list to `/api/pilots/lookup`. Failures come back as `{ ok: false, error }` and are toasted by `requestJson`.

---

### fetchPilotDangerOnServer(characterIds: number[]): Promise<FetchResult<PilotDangerResult>>
Posts one batch of character ids to `/api/pilots/danger`; the route rejects more than `apertureConfig.PILOT_DANGER_BATCH`. Failures are toasted by `requestJson`.
