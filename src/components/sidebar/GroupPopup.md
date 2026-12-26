## GroupPopup

**Purpose:** Hover popup for a corporation or alliance group in the Pilot Intel panel.
**File:** `src/components/sidebar/GroupPopup.tsx`

### Props

| Prop | Type | Required | Description |
|---|---|---|---|
| group | PilotGroup | yes | The corporation or alliance |
| name | string | yes | Its name |
| trigger | ReactElement | yes | The group's header button |

### Renders
`trigger`, with a popup covering the whole corporation or alliance rather than its listed pilots: the system most of its recent kills and losses happened in, with class or security, how many and since when; and the ship its members fly most in wormhole space. Either is described as absent when there is no record.

### Emits / Calls
- `fetchGroupCombatOnServer` (`@/lib/pilots/client`).

### Depends On
- `CombatPopup` — opening, loading and failures.
