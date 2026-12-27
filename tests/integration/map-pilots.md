## map-pilots.test.ts

**Purpose:** Runs the reported-pilot mutations against real Postgres (`RUN_DB_TESTS=1`).
**File:** `tests/integration/map-pilots.test.ts`

A 1,000-name list at EVE's longest name length commits within the `pg_notify` ceiling, repeats are relisted by id without duplicates, pilots not reported for a day are reaped (not on a deleted map, and not if pasted again), another map's ids are ignored, a ship is set and cleared on one pilot and refused unless it is a published ship, and removing a system drops its list and refuses further adds.
