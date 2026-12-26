## CombatPopup

**Purpose:** Hover popup that loads a zKillboard summary on first open, shared by the pilot and group popups.
**File:** `src/components/sidebar/CombatPopup.tsx`

### Props

| Prop | Type | Required | Description |
|---|---|---|---|
| name | string | yes | Heading of the popup |
| trigger | ReactElement | yes | The button that opens it |
| fetchData | () => Promise<FetchResult<T>> | yes | Loads the summary; should not toast failures |
| children | (data: T, loadedAt: number) => ReactNode | yes | The facts, as `dl` content |

### Behaviour & Interactions
- Opens on hover after a short delay, or on keyboard focus, beside the list so it does not cover the neighbouring rows.
- Loads on the first open only; the answer is kept while mounted. A failure is shown in the popup and tried again on the next open.

### Exports
- `CombatPopup`.
- `TopShipFact` — `{ ship, detail }`: the most used wormhole ship with its icon, or that there is none.
- `killsAndLosses(count)` — `57 kills and losses`, or `kill or loss` for one.

### Local State
- `loaded` (the answer and when it arrived), `loading`, `error`.
