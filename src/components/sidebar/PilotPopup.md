## PilotPopup

**Purpose:** A listed pilot's portrait and name, with a hover popup of their recent zKillboard activity.
**File:** `src/components/sidebar/PilotPopup.tsx`

### Props

| Prop | Type | Required | Description |
|---|---|---|---|
| pilot | PilotMatch | yes | The pilot to show |

### Renders
The portrait and name. The popup names the ship the pilot uses most in wormhole space, how many of their recent wormhole kills and losses used it, and how long ago their last kill anywhere was, with its EVE date. A pilot with no wormhole killmails, or no kills, is described as such.

### Emits / Calls
- `fetchPilotCombatOnServer` (`@/lib/pilots/client`).

### Depends On
- `CombatPopup` — opening, loading and failures.
- `ccpImageUrl` (`@/lib/integrations/links`), `formatAgoFromMs` (`@/lib/map/relativeTime`).
