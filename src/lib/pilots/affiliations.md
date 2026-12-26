## affiliations.ts

**Purpose:** Current corporation and alliance, with names, for a list of pilots.
**File:** `src/lib/pilots/affiliations.ts`

---

### affiliationsForPilots(characterIds: number[]): Promise<PilotAffiliationsResult>
Reads affiliations in bulk through `fetchAffiliations` (`@/lib/esi/affiliation`) and names through the `universe_entity_name` cache (`@/lib/eve/entityNames`), resolving only names that are missing or stale. An affiliation failure throws the ESI error; a name failure leaves that name out.

---

### Types
- `PilotAffiliation` = `{ corporationId: number; allianceId: number | null }`.
- `PilotAffiliationsResult` = `{ affiliations: Record<number, PilotAffiliation>; names: Record<number, string> }`, keyed by character id and by corporation/alliance id. Both re-exported from `src/types/index.ts`.
