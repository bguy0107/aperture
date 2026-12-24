## FollowCharacterButton

**Purpose:** Map-toolbar toggle that starts and stops following the active character.
**File:** `src/components/map/FollowCharacterButton.tsx`

### Renders
A small button reading "Follow" or "Following", with a tooltip naming the followed pilot and saying when they are offline.

### Behaviour & Interactions
- Must sit inside `MapActiveCharProvider`.
- Turning it on follows the character shown in the active-character selector. Disabled when none is located and nothing is followed.
- Stays on, and can be turned off, while the followed pilot is offline.

### Emits / Calls
- `useMapActiveChar()` — reads `activeCharId` and `followedChar`; calls `setFollowedCharId`.
