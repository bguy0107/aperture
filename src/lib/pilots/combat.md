## combat.ts

**Purpose:** Recent zKillboard activity behind the Pilot Intel popups: what a pilot, corporation or alliance flies in wormhole space, a pilot's last kill, and a group's busiest system.
**File:** `src/lib/pilots/combat.ts`

Every summary makes two paced zKillboard requests (`recentKillmails` through `pacedZkbRequest`), reads only the newest page of each, and is cached in process for `PILOT_COMBAT_TTL_MS`. Each throws the zKillboard client's errors.

The most used ship is tallied over wormhole-space kills and losses together, one use per killmail and pilot. Capsules and anything that is not a ship (structures, fighters) are not counted. A type missing from the SDE counts and is named by its id. On a tie, the most recently used ship wins.

---

### combatForPilot(characterId: number): Promise<PilotCombat>
The pilot's most used ship and the time of their newest kill in any space; losses don't count as kills.

---

### combatForGroup.corporation(id) / combatForGroup.alliance(id): Promise<GroupCombat>
Covers every member, listed on the map or not. The busiest system is where most of the newest page of kills and losses, in any space, happened; a tie goes to the most recent.

---

### Types
- `TopShip` = `{ typeId; name; uses }`.
- `PilotCombat` = `{ topShip: TopShip | null; wormholeKillmails: number; lastKillAt: string | null }`.
- `GroupCombat` = `{ topShip: TopShip | null; wormholeKillmails: number; topSystem: { name; security; killmails } | null; killmails: number; since: string | null }`. `killmails` is how many the system was picked from, the oldest dated `since`.
- `CombatResult<T>` = `{ ok: true; data: T } | { ok: false; error: string; slow?: boolean }`: the combat routes' answer. `slow` marks a failure worth asking again shortly.

All re-exported from `src/types/index.ts`.
