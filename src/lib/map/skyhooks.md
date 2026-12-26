## skyhooks.ts

**Purpose:** Finds raidable skyhooks near a system for the Intel panel.
**File:** `src/lib/map/skyhooks.ts`

---

### skyhooksNear(systemId: number, maxJumps: number): Promise<NearbySkyhooks>
Skyhooks from `universe_raidable_skyhook` in every system within `maxJumps` stargate jumps, the system itself included, whose theft window is open or still to come. Ordered by when the window opens, then by jumps. Distances come from a BFS over the memoized `getGateGraph()` adjacency, so mapped wormholes don't shorten them. A planet that hasn't been looked up yet has a null name and type.

**Parameters:**
- `systemId` — EVE solar-system id to measure from.
- `maxJumps` — furthest system to include.

**Returns:** The skyhooks, and `refreshedAt`: when the last successful `skyhook-refresh` run started, or null when there was none in the past day.
