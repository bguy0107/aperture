## combat.ts

**Purpose:** A pilot's most used ship in wormhole space and the time of their last kill, from zKillboard.
**File:** `src/lib/pilots/combat.ts`

---

### combatForPilot(characterId: number): Promise<PilotCombat>
Makes two paced zKillboard requests (`characterKillmails` through `pacedZkbRequest`) and caches the result in process for `PILOT_COMBAT_TTL_MS`. Throws the zKillboard client's errors.

- The ship is the one the pilot flew on most of their newest page of wormhole-space killmails, kills and losses together. Older killmails are not read. On a tie, the most recently used ship wins.
- Capsules and anything that is not a ship (structures, fighters) are not counted. A type missing from the SDE counts and is named by its id.
- The last kill is the newest kill in any space; losses don't count.

---

### Types
- `PilotCombat` = `{ topShip: { typeId, name, killmails } | null; wormholeKillmails: number; lastKillAt: string | null }`. `killmails` is how many of the `wormholeKillmails` used that ship. Re-exported from `src/types/index.ts`.
