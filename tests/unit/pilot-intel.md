## pilot-intel.test.tsx

**Purpose:** Covers the Pilot Intel panel, from pasted member list to zKillboard links.
**File:** `tests/unit/pilot-intel.test.tsx`

---

### resolvePilotList
Name order, repeats, unmatched names, ESI batch limits and the name cap, with `esiCall` mocked.

### groupPilots
Alliance and corporation groups, lone, NPC-corporation and unknown pilots, and rank order.

### pilotIntelTitle
The chain named by its first system's tag, the Home, and the cases with no name.

### PilotIntelModule
Paste-to-links flow, focus release, adding and clearing through the map's route client, failed adds, names that match no character, per-chain lists, danger order and colors, groups that expand, the hover popup and its retries, right-click removal, setting the current ship, and batched rating, with the route clients mocked.
