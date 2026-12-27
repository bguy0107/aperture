## pilotReap.ts

**Purpose:** Cron task that removes pilots from Pilot Intel once nobody has reported them for `PILOT_RETENTION_HOURS`.
**File:** `src/lib/jobs/tasks/pilotReap.ts`

---

### pilotReap: JobModule
- `name`: `'pilot-reap'`
- `cron`: every 30 minutes.
- `run`: `withInstrumentation('pilot-reap', reap)`.

### reap(): { deleted, failed }
Deletes `ap_map_pilot` rows whose `last_reported_at` is past the window, on maps that are not soft-deleted. Works map by map in batches, each one transaction and one system-initiated `pilot.removed` event (`characterId: null`) small enough for `pg_notify`. Rows locked by a concurrent change are left for the next run. A failed batch ends that map's turn and counts in `failed`; other maps carry on.
