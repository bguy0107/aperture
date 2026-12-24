## map-pilots.test.ts

**Purpose:** Runs the reported-pilot mutations against real Postgres (`RUN_DB_TESTS=1`).
**File:** `tests/integration/map-pilots.test.ts`

A 1,000-name list at EVE's longest name length commits within the `pg_notify` ceiling, repeats commit nothing, another map's ids are ignored, and removing a system drops its list and refuses further adds.
