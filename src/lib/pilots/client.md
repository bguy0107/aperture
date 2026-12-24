## client.ts

**Purpose:** Browser-side fetch wrapper for the pilot danger route.
**File:** `src/lib/pilots/client.ts`

---

### fetchPilotDangerOnServer(characterIds: number[]): Promise<FetchResult<PilotDangerResult>>
Posts one batch of character ids to `/api/pilots/danger`; the route rejects more than `apertureConfig.PILOT_DANGER_BATCH`. Failures are toasted by `requestJson`.
