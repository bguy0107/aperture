## PilotPopup

**Purpose:** A listed pilot's portrait and name, with a hover popup of their recent zKillboard activity.
**File:** `src/components/sidebar/PilotPopup.tsx`

### Props

| Prop | Type | Required | Description |
|---|---|---|---|
| pilot | PilotMatch | yes | The pilot to show |

### Renders
The portrait and name. Hovering or keyboard-focusing them opens a popup with the ship the pilot uses most in wormhole space, how many of their recent wormhole kills and losses used it, and how long ago their last kill anywhere was, with its EVE date.

### Behaviour & Interactions
- Opens beside the list, so it does not cover the neighbouring pilots.
- Opens after a short delay, and asks the server only on the first open; the answer is kept while the row is mounted.
- A failure is shown in the popup, not as a toast, and is tried again on the next open.
- A pilot with no wormhole killmails, or no kills, is described as such.

### Emits / Calls
- `fetchPilotCombatOnServer` (`@/lib/pilots/client`).

### Depends On
- `@base-ui/react/preview-card`, `ccpImageUrl` (`@/lib/integrations/links`), `formatAgoFromMs` (`@/lib/map/relativeTime`).

### Local State
- `loaded` (the answer and when it arrived), `loading`, `error`.
