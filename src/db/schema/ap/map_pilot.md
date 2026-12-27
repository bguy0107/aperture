## map_pilot.ts

**Purpose:** The `ap_map_pilot` table — pilots reported from Local, held per system on a map (migration 0079).
**File:** `src/db/schema/ap/map_pilot.ts`

---

### apMapPilot
`pgTable('ap_map_pilot', …)`:
- `id` — `bigserial` PK.
- `map_id` — `bigint` FK → `ap_map.id` `ON DELETE CASCADE`.
- `map_system_id` — `bigint` FK → `ap_map_system.id` `ON DELETE CASCADE`. The system the pilot was reported in.
- `eve_character_id` — `bigint`, no FK: any EVE character, usually unknown to this instance.
- `name` — `text`, the canonical ESI spelling at the time of the report.
- `ship_type_id` — `integer`, nullable FK → `universe_type.id` `ON DELETE SET NULL` (migration 0080). The ship a viewer set as the pilot's current one; null is unknown.
- `last_reported_at` — `timestamptz`, default `now()` (migration 0082). When a paste last named the pilot in this system; setting a ship does not move it.
- `created_at` — `timestamptz`, default `now()`.

**Indexes:** `ap_map_pilot_map_id_idx` on `(map_id)`; unique `ap_map_pilot_system_character_uq` on `(map_system_id, eve_character_id)`.

**Chains are not stored.** Which chain a row is listed in is worked out from the map's connections by `homeBranch` (`@/lib/map/subchainGraph`).

**Lifecycle:** hard-delete. Removing the system from the map deletes its rows in the same transaction (`removeSystem`), and the `pilot-reap` job deletes rows not reported again within `PILOT_RETENTION_HOURS`.

**Realtime/audit:** `pilot.added` / `pilot.updated` / `pilot.removed` event kinds on the `ap_map_event` path. Who reported a pilot, or set their ship, lives only in the event.
