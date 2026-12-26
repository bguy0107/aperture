## SetShipDialog

**Purpose:** Picks the ship a listed pilot is flying, from EVE's own ships only.
**File:** `src/components/sidebar/SetShipDialog.tsx`

### Props

| Prop | Type | Required | Description |
|---|---|---|---|
| pilotName | string | yes | The pilot being edited |
| shipName | string \| null | yes | Their current ship, null when unknown |
| onSet | (shipTypeId: number \| null) => void | yes | Called with the chosen ship, or null for unknown |
| onClose | () => void | yes | Called after a choice, or when dismissed |

### Renders
An open dialog with a search field and the matching ships, and **Set to Unknown** when a ship is set.

### Behaviour & Interactions
- Only a suggested ship can be chosen; text that matches none does nothing.
- Suggestions contain the typed text, an exact name first, then names starting with it. The arrow keys move the highlight and Enter picks it.
- Says so when the ship list fails to load or is empty.

### Emits / Calls
- `fetchShips` (`@/lib/reference/client`).

### Local State
- `ships`, `failed`, `query`, `activeIndex` (the highlighted suggestion).
