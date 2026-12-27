## client.ts

**Purpose:** Browser-side fetch wrappers for the pilot danger, affiliation and combat routes.
**File:** `src/lib/pilots/client.ts`

---

### fetchPilotDangerOnServer(characterIds: number[]): Promise<FetchResult<PilotDangerResult>>
Posts one batch of character ids to `/api/pilots/danger`; the route rejects more than `apertureConfig.PILOT_DANGER_BATCH`. Failures are toasted by `requestJson`.

---

### fetchPilotAffiliationsOnServer(characterIds: number[]): Promise<FetchResult<PilotAffiliationsResult>>
Posts character ids to `/api/pilots/affiliations`; the route rejects more than `apertureConfig.PILOT_AFFILIATION_BATCH`. Failures are toasted by `requestJson`.

---

### fetchPilotCombatOnServer(characterId: number): Promise<CombatResult<PilotCombat>>
Reads `/api/pilots/{characterId}/combat`. Failures are returned without a toast.

---

### fetchGroupCombatOnServer(kind: 'alliance' | 'corporation', id: number): Promise<CombatResult<GroupCombat>>
Reads `/api/pilots/groups/{kind}/{id}/combat`. Failures are returned without a toast.
