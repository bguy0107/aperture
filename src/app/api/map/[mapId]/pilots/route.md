## map/[mapId]/pilots/route.ts

**Purpose:** Adds and clears the pilots reported from Local on a map, and sets their current ship.
**File:** `src/app/api/map/[mapId]/pilots/route.ts`

Every handler requires the `map_update` right, which every viewer of the map has. One request can commit several events, so no response carries a top-level `eventId`; each payload has its own.

---

### POST /api/map/[mapId]/pilots
Body `{ mapSystemId, text }`, where `text` is a chat member list with one name per line. Resolves the names (`resolvePilotList`), lists the matches in that system (`addPilots`) and returns `{ ok, data: AddPilotsResult }`.

**Errors:** 401/404 from the guard; 400 for invalid input, too many names, or a system not on this map; 502 when ESI cannot resolve names.

---

### PATCH /api/map/[mapId]/pilots
Body `{ pilotIds: string[], shipTypeId: number | null }`: one pilot's `ap_map_pilot.id`s and the ship they fly, null for unknown. Returns `{ ok, data: MapEventPayload[] }` from `setPilotShip`; 400 when the type is not a ship.

---

### DELETE /api/map/[mapId]/pilots
Body `{ pilotIds: string[] }` (`ap_map_pilot.id`s). Returns `{ ok, data: MapEventPayload[] }` from `removePilots`.
