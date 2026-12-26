## groups.ts

**Purpose:** Arranges listed pilots into alliance and corporation groups. Pure.
**File:** `src/lib/pilots/groups.ts`

---

### groupPilots(pilots, affiliations, rank): PilotRow[]
Pilots who share an alliance form one group, whatever their corporations. Pilots in no alliance are grouped by corporation, unless it is an NPC corporation. A group needs at least two pilots; anyone else, and any pilot without a known affiliation, is a row of their own.

**Parameters:**
- `pilots` — `PilotMatch[]`, each pilot once.
- `affiliations` — `PilotAffiliation` by character id; null or absent when unknown.
- `rank` — a pilot's rank, higher first.

**Returns:** Groups first, ordered by their highest-ranked pilot and each with its own pilots in rank order, then single pilots in rank order. Ties keep the order of `pilots`.

---

### Types
- `PilotGroup` = `{ id: number; kind: 'alliance' | 'corporation'; pilots: PilotMatch[] }`.
- `PilotRow` = `PilotGroup | PilotMatch`.
