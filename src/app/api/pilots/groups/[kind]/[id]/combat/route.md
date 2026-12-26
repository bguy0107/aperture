## pilots/groups/[kind]/[id]/combat/route.ts

**Purpose:** Busiest system and most used wormhole ship of a corporation or alliance, for its Pilot Intel popup.
**File:** `src/app/api/pilots/groups/[kind]/[id]/combat/route.ts`

---

### GET /api/pilots/groups/[kind]/[id]/combat
`kind` is `corporation` or `alliance`; anything else is a 404. Returns `{ ok, data: GroupCombat }` from `combatForGroup` (`@/lib/pilots/combat`). Any signed-in character may call it.

**Errors:** those of `combatResponse` (`src/app/api/pilots/combatResponse.ts`).
