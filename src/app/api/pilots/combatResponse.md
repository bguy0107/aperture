## combatResponse.ts

**Purpose:** Session check, id validation and error mapping shared by the pilot and group combat routes.
**File:** `src/app/api/pilots/combatResponse.ts`

---

### combatResponse<T>(id: string, load: (id: number) => Promise<T>): Promise<Response>
Returns `{ ok, data }` with what `load` resolves to.

**Errors:**
- 401 — not signed in.
- 400 — not an EVE id.
- 429 — zKillboard is rate-limiting the server.
- 502 — zKillboard failed, or sent something unreadable.
