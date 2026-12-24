## danger.ts

**Purpose:** Paced, cached zKillboard danger ratings for batches of pilots.
**File:** `src/lib/pilots/danger.ts`

---

### dangerForPilots(characterIds: number[]): Promise<PilotDangerResult>
Rates each pilot through `characterDanger` (`@/lib/integrations/zkb`). Never rejects: a pilot whose request failed is left out of the result.

- Request starts are spaced by `PILOT_DANGER_SPACING_MS` across the whole process, whoever asked.
- Ratings, "no record" included, are cached in process for `PILOT_DANGER_TTL_MS`; concurrent requests for one pilot share a call. Failures are not cached.
- After a zKillboard rate limit, no request is sent until its `retry-after` (or `PILOT_DANGER_BACKOFF_MS`) has passed; cached ratings are still served.

---

### Types
- `PilotDangerResult` = `{ danger: Record<number, number | null>; rateLimited: boolean }`. `null` means no zKillboard record; an absent id could not be rated. Re-exported from `src/types/index.ts`.
