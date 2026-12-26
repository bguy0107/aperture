## route.ts — GET /api/reference/ships

**Purpose:** Returns every ship players can fly, for the Pilot Intel ship picker.
**File:** `src/app/api/reference/ships/route.ts`

### GET
**Query params:** none.

**Response:** `{ ok: true, data: ShipOption[] }` — `{ typeId, name }` by name, from `listShips()`. Not map-scoped.

**Responses:** 200 ok, 401 unauthenticated (no signed-in character).
