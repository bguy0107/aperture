## PilotLookup

**Purpose:** Turns a pasted Local member list into a list of pilots, each with a link to their zKillboard profile.
**File:** `src/components/sidebar/PilotLookup.tsx`

### Renders
A labelled paste field with **Look up** and **Clear** buttons, then the pilot count, a list of pilots each with a `zKill` link button, and any pasted names that match no character.

### Behaviour & Interactions
- Pasting replaces the whole field, looks the list up at once, and drops focus from the field, so a followed character's jumps are not held off by it.
- The field shrinks to one line while results are shown, and expands again on focus.
- Typed or edited text is looked up with the **Look up** button.
- Each lookup clears the previous results. Only the newest lookup's response is shown; clearing discards one in flight.
- Links open in a new tab.
- The list lives in component state: it survives selecting another system and is lost on reload or when the panel unmounts.

### Emits / Calls
- `lookUpPilotsOnServer` (`@/lib/pilots/client`) — failures are toasted there.
- `zkillboardCharacterUrl` (`@/lib/integrations/links`).

### Local State
- `text`, `result: PilotLookupResult | null`, `loading`.
