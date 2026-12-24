## universeIds.ts

**Purpose:** Zod decoder for `PostUniverseIds` (`getUniverseIds`) — batch exact-match name→id resolution.
**File:** `src/lib/esi/decoders/universeIds.ts`

---

### universeIdsSchema
Decodes `characters` as `{ id, name }[]`, absent when no name matched a character. ESI's other categories (corporations, types, systems, …) are dropped.

**Exports:** `universeIdsSchema`, `EsiUniverseIds`.
