## CombatPopup

**Purpose:** Hover popup that loads a zKillboard summary on first open, shared by the pilot and group popups.
**File:** `src/components/sidebar/CombatPopup.tsx`

### Props

| Prop | Type | Required | Description |
|---|---|---|---|
| name | string | yes | Heading of the popup |
| trigger | ReactElement | yes | The button that opens it |
| fetchData | () => Promise<CombatResult<T>> | yes | Loads the summary; should not toast failures |
| children | (data: T, loadedAt: number) => ReactNode | yes | The facts, as `dl` content |

### Behaviour & Interactions
- Opens on hover after a short delay, or on keyboard focus, beside the list so it does not cover the neighbouring rows.
- Loads on the first open only; the answer is kept while mounted. A failure's reason is shown in the popup, and the next open tries again.
- After `PILOT_COMBAT_SLOW_MS`, or once an answer is marked `slow`, it says zKillboard is still processing the data. A `slow` answer is asked for again after each pause in `PILOT_COMBAT_RETRY_MS` while the popup is open; the last reason shows when those run out.

### Exports
- `CombatPopup`.
- `TopShipFact` — `{ ship, detail }`: the most used wormhole ship with its icon, or that there is none.
- `killsAndLosses(count)` — `57 kills and losses`, or `kill or loss` for one.

### Local State
- `loaded` (the answer and when it arrived), `loading`, `slow`, `error`.
