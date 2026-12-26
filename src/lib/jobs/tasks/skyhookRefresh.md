## skyhookRefresh.ts

**Purpose:** Refreshes the raidable-skyhook feed from ESI.
**File:** `src/lib/jobs/tasks/skyhookRefresh.ts`

---

### skyhookRefresh
Graphile-worker job module named `skyhook-refresh`, scheduled every 5 minutes (matching ESI's `/skyhooks/raidable` cache), with `maxAttempts: 1` — each run is a full replace of the current snapshot, so the next tick supersedes a failed one entirely.

Fetches `getRaidableSkyhooks` through `esiCall`, skips skyhooks in systems the database doesn't know, and full-replaces `universe_raidable_skyhook` in a transaction. It then looks up name and type (`getUniversePlanet`, a few at a time) for planets not yet in `universe_planet`. That step is best-effort: a failed lookup never fails the run and is tried again next time, and a batch with no successes ends it early.

Returns `{ fetched, stored, planetsAdded, planetsMissing }` notes for `ap_job_run`.
