## skyhook-block.test.tsx

**Purpose:** Behaviour tests for the Intel panel's skyhook list and its feed decoder.
**File:** `tests/unit/skyhook-block.test.tsx`

---

### SkyhookBlock
Covers row contents, windows closing while shown, the remembered range, switching systems mid-load, a failed reload, copying a system name from the right-click menu, the refresh button with its cooldown and failure, and a stale or missing feed.

### raidableSkyhooksSchema
Accepts ESI's documented shape and rejects a bare array.
