## panelTitle.ts

**Purpose:** Names the selected chain in the Pilot Intel panel's title. Pure.
**File:** `src/lib/pilots/panelTitle.ts`

---

### pilotIntelTitle({ systems, connections, homeMapSystemId, mapSystemId }): string | null
`Pilot Intel of Pilots in <tag> Chain`, where the tag is that of the system the chain starts from (`homeBranchHead`), or `Pilot Intel of Pilots in Home` for the Home. Follows tags edited by hand as well as automatic ones.

**Returns:** `null` with no system selected, when that chain's first system has no tag, and when the map has no Home or no path to it.
