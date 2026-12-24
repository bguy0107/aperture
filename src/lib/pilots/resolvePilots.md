## resolvePilots.ts

**Purpose:** Resolves a pasted chat member list to EVE characters through ESI's public bulk name lookup.
**File:** `src/lib/pilots/resolvePilots.ts`

---

### resolvePilotList(text: string): Promise<PilotLookupResult>
Reads one name per line, drops blanks and repeats, and resolves the names in batches via `getUniverseIds` (no character token). Matching is exact on the whole name, case-insensitive.

**Returns:** the matched pilots in list order plus the names that match no character. Throws `TooManyNamesError`, or the underlying ESI error.

---

### TooManyNamesError
The list exceeds the per-lookup name cap; nothing was sent to ESI.

---

### Types
- `PilotMatch` = `{ characterId, name }`, with the name in its canonical ESI spelling.
- `PilotLookupResult` = `{ pilots, notFound }`.

Both re-exported from `src/types/index.ts`.
