## PilotIntelMenu

**Purpose:** Right-click menu for the rows of the Pilot Intel panel.
**File:** `src/components/sidebar/PilotIntelMenu.tsx`

### Props

| Prop | Type | Required | Description |
|---|---|---|---|
| removeLabel | string | yes | Text of the remove action |
| onRemove | () => void | yes | Called when removal is chosen |
| onSetShip | () => void | no | Called when **Set Current Ship** is chosen; without it that action is not offered |
| render | ReactElement | yes | Element the menu's area renders as |
| children | ReactNode | yes | Contents of that area |

### Behaviour & Interactions
- Opens at the pointer on right-click or a long press anywhere in the area, in place of the browser's menu, and from the keyboard's menu key while something inside has focus.

### Depends On
- `@base-ui/react/context-menu`, `MenuItem` (`@/components/ui/menu`).
