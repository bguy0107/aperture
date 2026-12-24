## pilot-danger.test.ts

**Purpose:** Covers pacing, caching and rate-limit backoff of zKillboard danger ratings.
**File:** `tests/unit/pilot-danger.test.ts`

---

### dangerForPilots
Runs on fake timers with `characterDanger` mocked: request spacing, shared cached ratings, retry after a failure, and silence until a rate limit has passed.
