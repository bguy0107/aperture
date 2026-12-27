## skyhook-refresh.test.ts

**Purpose:** Real-Postgres coverage for the raidable-skyhook worker and the nearby-skyhook lookup.
**File:** `tests/integration/jobs/skyhook-refresh.test.ts`

---

### skyhook-refresh
Mocks ESI and runs the instrumented job over a small line of gated systems. Covers full replacement of the snapshot, skipped unknown systems, one lookup per planet, a failed lookup being retried on the next run, and `skyhooksNear` range, jump counts, ordering, closed windows and `refreshedAt`.

Scheduled runs are skipped unless a live map shows a null-sec system. Requested refreshes share one run and one cooldown, which is shorter after a failure; the test stands in for the worker.
