## PilotPopup

**Purpose:** A listed pilot's portrait, name and current ship, with a hover popup of their recent zKillboard activity.
**File:** `src/components/sidebar/PilotPopup.tsx`

### Props

| Prop | Type | Required | Description |
|---|---|---|---|
| pilot | PilotMatch | yes | The pilot to show |
| shipName | string \| null | yes | The ship they are set as flying; null shows as Unknown |

### Renders
The portrait, name and current ship. The popup names the ship the pilot uses most in wormhole space, how many of their recent wormhole kills and losses used it, and how long ago their last kill anywhere was, with its EVE date. A pilot with no wormhole killmails, or no kills, is described as such.

### Emits / Calls
- `fetchPilotCombatOnServer` (`@/lib/pilots/client`).

### Depends On
- `CombatPopup` — opening, loading and failures.
- `ccpImageUrl` (`@/lib/integrations/links`), `formatAgoFromMs` (`@/lib/map/relativeTime`).
