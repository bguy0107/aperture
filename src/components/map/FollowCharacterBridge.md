## FollowCharacterBridge

**Purpose:** Selects the followed character's system on the map each time they enter one, so every per-system panel shows where that pilot is.
**File:** `src/components/map/FollowCharacterBridge.tsx`

### Props

| Prop | Type | Required | Description |
|---|---|---|---|
| systems | MapSystemNode[] | yes | Current visible systems, for resolving the pilot's EVE system to a map system. |
| isCanvasBusy | () => boolean | yes | Read when a move would be applied; true defers it. |
| onFollow | (mapSystemId: string) => void | yes | Called with the map system to select. |

### Renders
Nothing.

### Behaviour & Interactions
- Must sit inside `MapActiveCharProvider`.
- Turning follow on, or changing the followed character, selects that pilot's system at once. After that each move is applied once: a manual selection holds until the pilot's next jump.
- A pilot in a system that isn't on the map leaves the selection alone; the system is selected when it is added.
- A pilot going offline leaves the selection alone, and coming back online in the same system does not re-select it.
- A move is held, and re-checked on a short interval, while `isCanvasBusy()` is true, a dialog is open, or a text field has focus in a focused page. A text field in an unfocused page (the viewer is in the game client) does not hold it, since the blur has already committed the draft. Only the latest move is applied when the hold ends.

### Emits / Calls
- `useMapActiveChar()` — reads `followedChar`.
- `onFollow(mapSystemId)`
