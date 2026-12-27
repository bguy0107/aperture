## skyhooks.ts

**Purpose:** Finds raidable skyhooks near a system for the Intel panel, and refreshes the feed on request.
**File:** `src/lib/map/skyhooks.ts`

---

### skyhooksNear(systemId: number, maxJumps: number): Promise<NearbySkyhooks>
Skyhooks from `universe_raidable_skyhook` in every system within `maxJumps` stargate jumps, the system itself included, whose theft window is open or still to come. Ordered by when the window opens, then by jumps. Distances come from a BFS over the memoized `getGateGraph()` adjacency, so mapped wormholes don't shorten them. A planet that hasn't been looked up yet has a null name and type.

**Parameters:**
- `systemId` — EVE solar-system id to measure from.
- `maxJumps` — furthest system to include.

**Returns:** The skyhooks; `refreshedAt`, when the last successful `skyhook-refresh` run that called ESI started, or null when none is on record; and `refreshAvailableAt`, when a new refresh may be requested, or null when one never ran.

---

### requestSkyhookRefresh(): Promise<SkyhookRefreshOutcome>
Enqueues `skyhook-refresh` and waits up to `SKYHOOK_REFRESH_WAIT_MS` for it to finish. The whole instance shares one cooldown, longer after a success than after a failure: a request inside it does not call ESI and gets the latest run's outcome, waiting for that run if it is still going.

**Returns:** `'refreshed'`, `'failed'`, or `'pending'` when the run had not finished in time.
