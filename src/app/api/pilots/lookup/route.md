## pilots/lookup/route.ts

**Purpose:** Resolves a pasted chat member list to pilots for the Intel panel.
**File:** `src/app/api/pilots/lookup/route.ts`

---

### POST /api/pilots/lookup
Body `{ text: string }`. Returns `{ ok, data: PilotLookupResult }` from `resolvePilotList` (`@/lib/pilots/resolvePilots`). Any signed-in character may call it; it reads public ESI data and stores nothing.

**Errors:**
- 401 — not signed in.
- 400 — invalid JSON, text over the length cap, or too many distinct names.
- 502 — ESI failure (breaker open, http, downtime, decode).
