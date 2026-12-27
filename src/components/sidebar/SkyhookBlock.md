## SkyhookBlock

**Purpose:** Lists raidable skyhooks near a null-sec system, with how far away each is and when it can be raided.
**File:** `src/components/sidebar/SkyhookBlock.tsx`

### Props

| Prop | Type | Required | Description |
|---|---|---|---|
| systemId | number | yes | EVE solar-system id the jumps are counted from |

### Renders
A heading with a refresh button and a range picker, how long ago the feed was updated, then one entry per skyhook: planet name (system name until the planet is looked up), `Ice` or `Lava`, stargate jumps, a countdown and the window in EVE time. Entries are ordered by when the window opens, so open ones come first.

### Behaviour & Interactions
- The range is each viewer's own, stored in `localStorage` under `aperture:intel:skyhook-range`.
- The list covers only skyhooks that are open or open soon, because that is all the ESI feed carries.
- The refresh button updates the feed from ESI for everyone. It is disabled while a refresh runs and during the cooldown everyone shares; its tooltip says when it can be used again. A failure is toasted.
- Reloads the stored list every minute, and counts down in between. A skyhook drops off the list when its window closes.
- A list is only shown for the system and range it was loaded for. If a reload fails, the list stays, with the error above it.
- Right-clicking or long-pressing an entry offers **Copy system name**, which copies the system's name without the planet number and confirms with a toast.
- Warns when the feed has missed its automatic refresh, and says so when it never has.

### Emits / Calls
- `GET /api/system/[systemId]/skyhooks?jumps=`
- `POST /api/skyhooks/refresh`

### Depends On
- `persisted` (`@/components/map/useMapHeatmap`), `SKYHOOK_RANGES` / `DEFAULT_SKYHOOK_RANGE` (`@/lib/map/skyhookRange`), `requestJson` (`@/lib/http/fetchJson`), `Button`, `Select`, `MenuItem`, `@base-ui/react/context-menu`, `sonner`.
