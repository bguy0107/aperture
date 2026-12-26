## skyhook.ts

**Purpose:** The `universe_raidable_skyhook` and `universe_planet` tables — ESI-fed caches behind the Intel panel's skyhook list.
**File:** `src/db/schema/universe/skyhook.ts`

---

### universeRaidableSkyhook
`pgTable('universe_raidable_skyhook', …)`, one row per skyhook in the ESI feed (migration 0081):
- `planet_id` — `integer` PK. A planet holds at most one skyhook. No FK: the planet's own row is filled in separately and may be missing.
- `system_id` — `integer`, not null, FK → `universe_system.id` `ON DELETE CASCADE`, indexed.
- `raidable_from` / `raidable_until` — `timestamptz`, not null. The theft window.

### universePlanet
`pgTable('universe_planet', …)`:
- `id` — `integer` PK, the EVE planet id.
- `system_id` — `integer`, not null, FK → `universe_system.id` `ON DELETE CASCADE`.
- `name` — `text`, not null (e.g. `1DQ1-A IV`).
- `type_id` — `integer`, not null. The planet's type (lava, ice, …).

### Notes
- **Mutable ESI caches, not static SDE.** `universe_raidable_skyhook` is full-replaced each run by the `skyhook-refresh` job. `universe_planet` holds only planets that have appeared in that feed, and its rows are never re-fetched.
- The feed covers only windows that are open or open shortly, so a skyhook with no row here may still exist.
