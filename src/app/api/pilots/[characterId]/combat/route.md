## pilots/[characterId]/combat/route.ts

**Purpose:** Most used wormhole ship and last kill of one pilot, for the Pilot Intel popup.
**File:** `src/app/api/pilots/[characterId]/combat/route.ts`

---

### GET /api/pilots/[characterId]/combat
Returns `{ ok, data: PilotCombat }` from `combatForPilot` (`@/lib/pilots/combat`). Any signed-in character may call it.

**Errors:** those of `combatResponse` (`src/app/api/pilots/combatResponse.ts`).
