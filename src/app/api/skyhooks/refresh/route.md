## route.ts — POST /api/skyhooks/refresh

**Purpose:** Refreshes the raidable-skyhook feed on request, for the Intel panel's refresh button.
**File:** `src/app/api/skyhooks/refresh/route.ts`

### POST /api/skyhooks/refresh
- **Access:** any logged-in character (`getSession`; 401 otherwise).
- **Returns:** `{ ok: true, data: null }` once the feed is fresh, including when the shared cooldown let a recent refresh stand in. Otherwise `{ ok: false, error }`: 502 when the refresh failed, 504 when it is still running, 500 on anything else.
- Delegates to `requestSkyhookRefresh` (`@/lib/map/skyhooks`), which runs the `skyhook-refresh` job.
