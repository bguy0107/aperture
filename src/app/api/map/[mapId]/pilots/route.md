## map/[mapId]/pilots/route.ts

**Purpose:** Adds and clears the pilots reported from Local on a map.
**File:** `src/app/api/map/[mapId]/pilots/route.ts`

Both handlers require the `map_update` right, which every viewer of the map has. One request can commit several events, so neither response carries a top-level `eventId`; each payload has its own.

---

### POST /api/map/[mapId]/pilots
Body `{ mapSystemId, text }`, where `text` is a chat member list with one name per line. Resolves the names (`resolvePilotList`), lists the matches in that system (`addPilots`) and returns `{ ok, data: AddPilotsResult }`.

**Errors:** 401/404 from the guard; 400 for invalid input, too many names, or a system not on this map; 502 when ESI cannot resolve names.

---

### DELETE /api/map/[mapId]/pilots
Body `{ pilotIds: string[] }` (`ap_map_pilot.id`s). Returns `{ ok, data: MapEventPayload[] }` from `removePilots`.
