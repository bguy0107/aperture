## PilotIntelModule

**Purpose:** Lists the pilots reported in the selected system's chain, ranked by danger, each with a link to their zKillboard profile. The list is stored on the map and shared by everyone viewing it.
**File:** `src/components/sidebar/PilotIntelModule.tsx`

### Props

| Prop | Type | Required | Description |
|---|---|---|---|
| mapId | string | yes | Map the pilots belong to |
| system | MapSystemNode \| null | yes | Selected system; pilots are added to it and its chain decides what is listed |
| systems | MapSystemNode[] | yes | Every system on the map |
| connections | MapConnectionEdge[] | yes | Every connection on the map |
| homeMapSystemId | string \| null | yes | The map's Home, which chains branch from |
| pilots | MapPilot[] | yes | Every pilot reported on the map |
| onPilotEvents | (payloads: MapEventPayload[]) => void | yes | Applies the events an add, ship change, remove or clear committed |

### Renders
A card with the pilot count, **Add** and **Clear** buttons and a paste field, then a warning naming any entries of this viewer's latest add that match no character, then the pilots, each with their portrait, current ship and a `zKill` link button colored by danger, with those who share an alliance or corporation nested under its name. The panel's title, which names the chain, lives in the dashboard panel's tab (`pilotIntelTitle`).

### Behaviour & Interactions
- A chain is one branch off the Home (`homeBranch`). The Home has a list of its own. Without a Home, or with no path to it, the chain is everything connected to the selected system.
- Each pilot belongs to the system they were reported in and is listed in every system of the chain that system is in at the moment, so lists join or split with the chains.
- With no system selected the field is disabled and nothing is listed.
- Pasting adds the list at once, leaves the field empty, and drops focus from it, so a followed character's jumps are not held off by it.
- Typed text is added with **Enter** or the **Add** button, which also empty the field; Enter drops focus from it too. Shift+Enter starts a new line. A failed add, or one where no name matches a character, puts its names back if the field is still empty.
- A pilot reported more than once in a chain is listed once.
- A pilot drops off for everyone 24 hours after they were last reported in a system. Pasting them there again restarts the 24 hours and keeps their ship.
- **Clear** empties the field and removes the chain's pilots for everyone; other chains keep theirs. It is disabled while an add is in flight.
- Right-clicking a pilot, inside a group or not, offers to remove them; right-clicking a group's header offers to remove all its listed pilots. Either applies to this chain, for everyone, wherever in it they were reported. Adding a removed pilot again lists them again.
- A pilot's menu also offers **Set Current Ship**, which takes only EVE ships and is saved for everyone, on every report of the pilot in this chain. A pilot shows as Unknown until one is set. When a pilot has several reports, the latest with a ship decides what is shown.
- The field shrinks to one line while results are shown, and expands again on focus.
- Each viewer fetches danger ratings for the pilots they are shown, in batches, and the list re-sorts as each batch lands. Ratings already fetched are kept across chains.
- Two or more pilots of one alliance are nested in a group named after it; pilots in no alliance are grouped by player corporation the same way (`groupPilots`). Everyone else is listed on their own. Pilots show ungrouped until their affiliation arrives, or if it cannot be looked up.
- Groups start collapsed and show their corporation or alliance logo and their pilot count, colored by their most dangerous pilot. Which groups are expanded is each viewer's own.
- Groups are listed above single pilots, with a **Single Pilots** divider between them when there are both, and ranked among themselves by their most dangerous pilot.
- Single pilots, and the pilots inside a group, are ordered from most dangerous to most snuggly, then pilots without a rating, then pilots with no zKillboard record. Ties keep the order they were reported in.
- The button color runs from red (dangerous) through yellow to green (snuggly) and is neutral without a rating. Its tooltip and accessible name give the percentages.
- Rating stops when zKillboard rate-limits the server or a request fails, and starts again when this viewer adds pilots or newly listed pilots need a rating. It covers the newest `PILOT_DANGER_MAX` pilots of the chain; the count line says how many are not rated.
- Links open in a new tab.

### Emits / Calls
- `addPilotsOnServer`, `setPilotShipOnServer`, `removePilotsOnServer` (`@/lib/map/client`) — failures are toasted there.
- `onPilotEvents(payloads)` — after a successful add, ship change, remove or clear.
- `fetchPilotDangerOnServer` (`@/lib/pilots/client`), one batch at a time.
- `fetchPilotAffiliationsOnServer` (`@/lib/pilots/client`), for listed pilots not looked up yet. A failure is retried when the list changes or this viewer adds pilots.
- `ccpImageUrl`, `zkillboardCharacterUrl` (`@/lib/integrations/links`).

### Depends On
- `homeBranch` (`@/lib/map/subchainGraph`), `groupPilots` (`@/lib/pilots/groups`).
- `GroupPopup` — the popup on a group's header, about the whole corporation or alliance.
- `PilotIntelMenu` — the right-click menu on each row; `SetShipDialog` — the ship picker.
- `PilotPopup` — each pilot's portrait, name and current ship, with their activity popup.

### Local State
- `text`, `adding` (adds in flight), `clearing`, `unmatched` (names from the latest add that match no character, and its system).
- `shipFor` — the pilot whose ship is being set.
- Danger ratings by character id, the ids that got none, and where rating is paused.
- Affiliations by character id and corporation/alliance names by id.
- `expanded` — ids of the expanded groups.
