## skyhooks.ts

**Purpose:** Zod decoders for the raidable-skyhook feed and the planet lookup that names its rows.
**File:** `src/lib/esi/decoders/skyhooks.ts`

---

### raidableSkyhooksSchema
`{ skyhooks: { planet_id, solar_system_id, theft_vulnerability: { start, end } }[] }`, for `getRaidableSkyhooks`. `start` and `end` are ISO timestamps.

**Type:** `EsiRaidableSkyhooks = z.infer<typeof raidableSkyhooksSchema>`.

---

### universePlanetSchema
`{ planet_id, system_id, name, type_id }`, for `getUniversePlanet`.

**Type:** `EsiUniversePlanet = z.infer<typeof universePlanetSchema>`.
