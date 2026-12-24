## pilots/danger/route.ts

**Purpose:** zKillboard danger ratings for the Intel panel's pilot lookup.
**File:** `src/app/api/pilots/danger/route.ts`

---

### POST /api/pilots/danger
Body `{ characterIds: number[] }`, at most `PILOT_DANGER_BATCH`. Returns `{ ok, data: PilotDangerResult }` from `dangerForPilots` (`@/lib/pilots/danger`). Any signed-in character may call it.

zKillboard trouble is not an error status: pilots it could not rate are absent from `danger`, and `rateLimited` tells the caller to stop asking.

**Errors:**
- 401 — not signed in.
- 400 — invalid JSON or input, or too many ids.
