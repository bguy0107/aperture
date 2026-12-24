## pilots.ts

**Purpose:** Adds and removes the pilots reported from Local on a map (`ap_map_pilot`).
**File:** `src/lib/map/mutations/pilots.ts`

Both mutations run in one transaction and emit one event per batch of rows, which keeps each payload under the 8 KB `pg_notify` ceiling. Events are committed on the outer transaction, so they reach viewers and the audit log but enqueue no Discord webhook. Both return `{ ok: true, data: MapEventPayload[] }` or `{ ok: false, error }`, with an empty array when nothing changed.

---

### addPilots({ mapId, mapSystemId, characterId, pilots })
Lists pilots in a system and emits `pilot.added`. Pilots already listed in that system are skipped. Fails when the system is not a visible system of `mapId`; the system row is share-locked, so a concurrent removal cannot leave pilots on a hidden system.

---

### removePilots({ mapId, characterId, pilotIds })
Deletes rows by `ap_map_pilot.id` and emits `pilot.removed`. Ids that are gone or belong to another map are ignored.

---

### Types
- `AddPilotsResult` = `{ payloads: MapEventPayload[]; notFound: string[] }` — the add route's `data`. Re-exported from `src/types/index.ts`.
