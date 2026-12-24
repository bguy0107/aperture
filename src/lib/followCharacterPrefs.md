## followCharacterPrefs.ts

**Purpose:** Client-only localStorage store of the character a map's selection follows, one key per map.
**File:** `src/lib/followCharacterPrefs.ts`

The choice never leaves the browser. An open tab keeps its own value, so two tabs on one map can follow different pilots; the stored value seeds the next page load.

---

### followedCharacterKey(mapId: string): string
The localStorage key for one map (`aperture:map:<mapId>:followed-character`).

### readFollowedCharacter(mapId: string): number | null
The followed character id, or null when follow is off or the stored value is missing, malformed or unreadable.

### writeFollowedCharacter(mapId: string, characterId: number | null): void
Persists the followed character (null removes the key) and notifies subscribers in this tab.

### useFollowedCharacter(mapId: string): number | null
`useSyncExternalStore` hook over `readFollowedCharacter`. Null on the server.
