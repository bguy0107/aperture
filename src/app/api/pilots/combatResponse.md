## combatResponse.ts

**Purpose:** Session check, id validation and error mapping shared by the pilot and group combat routes.
**File:** `src/app/api/pilots/combatResponse.ts`

---

### combatResponse<T>(id: string, load: (id: number) => Promise<T>): Promise<Response>
Returns a `CombatResult<T>` (`src/lib/pilots/combat.ts`): `{ ok, data }` with what `load` resolves to.

**Errors:**
- 401 — not signed in.
- 400 — not an EVE id.
- 429 — zKillboard is rate-limiting the server.
- 504 — zKillboard timed out (`slow`).
- 502 — zKillboard answered with a server error (`slow`), refused the request, sent something unreadable, or can't be connected to.
- 500 — anything else, such as the database.

`error` names the reason, with zKillboard's status where there is one. `slow: true` tells the caller to ask again shortly. Every zKillboard or loading failure is logged as the warning `zkb.combat_failed`, with the underlying error and the start of zKillboard's response.
