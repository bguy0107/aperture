## pilots/affiliations/route.ts

**Purpose:** Corporation and alliance of each pilot in the Pilot Intel panel.
**File:** `src/app/api/pilots/affiliations/route.ts`

---

### POST /api/pilots/affiliations
Body `{ characterIds: number[] }`, at most `PILOT_AFFILIATION_BATCH`. Returns `{ ok, data: PilotAffiliationsResult }` from `affiliationsForPilots` (`@/lib/pilots/affiliations`). Any signed-in character may call it.

**Errors:**
- 401 — not signed in.
- 400 — invalid input, or too many ids.
- 502 — the affiliations could not be read from ESI.
