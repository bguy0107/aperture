## zkbRequests.ts

**Purpose:** Shared pacing and in-process caching for Pilot Intel's zKillboard requests.
**File:** `src/lib/pilots/zkbRequests.ts`

---

### pacedZkbRequest<T>(request: () => Promise<T>): Promise<T>
Runs `request` in the next free slot. Request starts are spaced by `PILOT_DANGER_SPACING_MS` across the whole process, whoever asked. After a zKillboard rate limit, every request fails with `ZkbRateLimitError` until its `retry-after` (or `PILOT_DANGER_BACKOFF_MS`) has passed.

---

### cachedById<T>(load, { ttlMs, max }): (id: number) => Promise<T>
Wraps `load` in an in-process cache keyed by EVE id. Concurrent calls for one id share a load, failures are not kept, and the oldest entry goes once more than `max` are held.
