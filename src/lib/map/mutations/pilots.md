## pilots.ts

**Purpose:** Adds and removes the pilots reported from Local on a map, and sets their current ship (`ap_map_pilot`).
**File:** `src/lib/map/mutations/pilots.ts`

Each mutation runs in one transaction. Adds and removals emit one event per batch of rows, which keeps each payload under the 8 KB `pg_notify` ceiling. Events are committed on the outer transaction, so they reach viewers and the audit log but enqueue no Discord webhook. All return `{ ok: true, data: MapEventPayload[] }` or `{ ok: false, error }`, with an empty array when nothing changed.

---

### addPilots({ mapId, mapSystemId, characterId, pilots })
Lists pilots in a system and emits `pilot.added`. Pilots already listed in that system keep their row and ship; their `last_reported_at` is reset, and the event names them by id under `relisted`. Fails when the system is not a visible system of `mapId`; the system row is locked, so a concurrent removal cannot leave pilots on a hidden system and concurrent adds to one system run in turn.

---

### setPilotShip({ mapId, characterId, pilotIds, shipTypeId })
Sets the current ship on the given reports of one pilot and emits one `pilot.updated`; a null `shipTypeId` makes it unknown. Fails when the type is not a published ship (`findShip`) or the ids name more than one pilot. Reports that already have that ship, are gone, or belong to another map are ignored.

---

### removePilots({ mapId, characterId, pilotIds })
Deletes rows by `ap_map_pilot.id` and emits `pilot.removed`. Ids that are gone or belong to another map are ignored.

---

### Types
- `AddPilotsResult` = `{ payloads: MapEventPayload[]; notFound: string[] }` — the add route's `data`. Re-exported from `src/types/index.ts`.
