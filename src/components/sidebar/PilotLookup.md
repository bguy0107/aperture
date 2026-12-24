## PilotLookup

**Purpose:** Turns a pasted Local member list into a list of pilots ranked by danger, each with a link to their zKillboard profile.
**File:** `src/components/sidebar/PilotLookup.tsx`

### Renders
A labelled paste field with **Look up** and **Clear** buttons, then the pilot count, a list of pilots each with a `zKill` link button colored by danger, and any pasted names that match no character.

### Behaviour & Interactions
- Pasting looks the list up at once, leaves the field empty, and drops focus from it, so a followed character's jumps are not held off by it.
- Typed text is looked up with the **Look up** button, which also empties the field. A failed lookup puts its names back if the field is still empty.
- Each lookup adds to the list: a pilot or unmatched name already there is not repeated, and a pilot's rating is refreshed.
- **Clear** empties the field, the pilots and the unmatched names, and discards lookups in flight.
- The field shrinks to one line while results are shown, and expands again on focus.
- Names show as soon as they resolve; danger ratings follow in batches, and the list re-sorts as each batch lands.
- Order is most dangerous to most snuggly, then pilots without a rating, then pilots with no zKillboard record. Ties keep the order they were added in.
- The button color runs from red (dangerous) through yellow to green (snuggly) and is neutral without a rating. Its tooltip and accessible name give the percentages.
- Rating stops early when zKillboard rate-limits the server or a request fails, and covers only the first `PILOT_DANGER_MAX` pilots of a paste; the count line says how many are not rated.
- Links open in a new tab.
- The list lives in component state: it survives selecting another system and is lost on reload or when the panel unmounts.

### Emits / Calls
- `lookUpPilotsOnServer` (`@/lib/pilots/client`) — failures are toasted there.
- `fetchPilotDangerOnServer` (`@/lib/pilots/client`), one batch at a time.
- `zkillboardCharacterUrl` (`@/lib/integrations/links`).

### Local State
- `text`, `result: PilotLookupResult`, `danger` (rating by character id), `lookups` and `ratings` (requests in flight).
