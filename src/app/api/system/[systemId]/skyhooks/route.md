## route.ts — GET /api/system/[systemId]/skyhooks

**Purpose:** Raidable skyhooks near a system, for the Intel panel.
**File:** `src/app/api/system/[systemId]/skyhooks/route.ts`

### GET /api/system/[systemId]/skyhooks?jumps=
- **Query:** `jumps` (int, 0 to `MAX_SKYHOOK_RANGE`, required). `systemId` from the path (coerced int). Anything else → 400.
- **Access:** any logged-in character (`getSession`; 401 otherwise). The feed is public universe data, not map-scoped.
- **Returns:** `{ ok: true, data: NearbySkyhooks }`, or `{ ok: false, error }` with 500 when the lookup fails.
- Delegates to `skyhooksNear` (`@/lib/map/skyhooks`). Reads the database only; never calls ESI.
