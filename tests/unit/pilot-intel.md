## pilot-intel.test.tsx

**Purpose:** Covers the Pilot Intel panel, from pasted member list to zKillboard links.
**File:** `tests/unit/pilot-intel.test.tsx`

---

### resolvePilotList
Name order, repeats, unmatched names, ESI batch limits and the name cap, with `esiCall` mocked.

### groupPilots
Alliance and corporation groups, lone, NPC-corporation and unknown pilots, and rank order.

### PilotIntelModule
Paste-to-links flow, focus release, adding and clearing through the map's route client, failed adds, per-chain lists, danger order and colors, groups that expand, and batched rating, with the route clients mocked.
