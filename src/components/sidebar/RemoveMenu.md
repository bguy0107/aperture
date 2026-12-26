## RemoveMenu

**Purpose:** Right-click menu with a single remove action, for the rows of the Pilot Intel panel.
**File:** `src/components/sidebar/RemoveMenu.tsx`

### Props

| Prop | Type | Required | Description |
|---|---|---|---|
| label | string | yes | Text of the action |
| onRemove | () => void | yes | Called when it is chosen |
| render | ReactElement | yes | Element the menu's area renders as |
| children | ReactNode | yes | Contents of that area |

### Behaviour & Interactions
- Opens at the pointer on right-click or a long press anywhere in the area, in place of the browser's menu, and from the keyboard's menu key while something inside has focus.

### Depends On
- `@base-ui/react/context-menu`, `MenuItem` (`@/components/ui/menu`).
