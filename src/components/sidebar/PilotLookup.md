## PilotLookup

**Purpose:** Turns a pasted Local member list into a list of pilots ranked by danger, each with a link to their zKillboard profile.
**File:** `src/components/sidebar/PilotLookup.tsx`

### Renders
A labelled paste field with **Look up** and **Clear** buttons, then the pilot count, a list of pilots each with a `zKill` link button colored by danger, and any pasted names that match no character.

### Behaviour & Interactions
- Pasting replaces the whole field, looks the list up at once, and drops focus from the field, so a followed character's jumps are not held off by it.
- The field shrinks to one line while results are shown, and expands again on focus.
- Typed or edited text is looked up with the **Look up** button.
- Each lookup clears the previous results. Only the newest lookup's response is shown; clearing discards one in flight.
- Names show as soon as they resolve; danger ratings follow in batches, and the list re-sorts as each batch lands.
- Order is most dangerous to most snuggly, then pilots without a rating, then pilots with no zKillboard record. Ties keep the pasted order.
- The button color runs from red (dangerous) through yellow to green (snuggly) and is neutral without a rating. Its tooltip and accessible name give the percentages.
- Rating stops early when zKillboard rate-limits the server or a request fails, and covers only the first `PILOT_DANGER_MAX` pilots; the count line says how many are not rated.
- Links open in a new tab.
- The list lives in component state: it survives selecting another system and is lost on reload or when the panel unmounts.

### Emits / Calls
- `lookUpPilotsOnServer` (`@/lib/pilots/client`) — failures are toasted there.
- `fetchPilotDangerOnServer` (`@/lib/pilots/client`), one batch at a time.
- `zkillboardCharacterUrl` (`@/lib/integrations/links`).

### Local State
- `text`, `result: PilotLookupResult | null`, `danger` (rating by character id), `loading`, `rating`.
