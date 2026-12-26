## zkb.ts

**Purpose:** zKillboard REST client for read-only recent kill summaries, pilot danger ratings, and killmails by pilot, corporation or alliance.
**File:** `src/lib/integrations/zkb.ts`

---

### recentKillsForSystem(systemId: number, limit?: number): Promise<RecentKillSummary[]>
Fetches recent kills for one solar system from zKillboard, decodes the response with Zod, honours 420/429 rate-limit responses, and maps killmails into compact sidebar summaries.

**Parameters:**
- `systemId` - EVE solar-system id.
- `limit` - maximum rows returned after decoding.

**Returns:** Recent kill summaries — `killmailId`, ESI `hash`, zKillboard `href`, and zkb `totalValue`. The list endpoint carries nothing else; victim / ship / time / attacker count are resolved from the full ESI killmail (via `hash`) by `@/lib/map/killboard`.

---

### characterDanger(characterId: number): Promise<number | null>
zKillboard's danger rating for a character, from 0 (snuggly) to 100 (dangerous). A character with only kills rates 100 and one with only losses 0. Returns null when zKillboard has no kills or losses for them, or does not know the id. Throws the same errors as `recentKillsForSystem`.

---

### recentKillmails(entity: ZkbEntity, scope: 'kills' | 'w-space' | 'all'): Promise<EntityKillmail[]>
The newest page of killmails of a character, corporation or alliance (`{ type, id }`), newest first: its kills in any space, or its kills and losses together in wormhole space or everywhere. Each is `{ time, solarSystemId, shipTypeIds }`, one ship for each of the entity's pilots on the killmail whose ship is named. Reads the full ESI killmail bodies the endpoint returns; a response without them fails to decode. Waits up to `ZKB_KILLMAILS_TIMEOUT_MS`. Throws the same errors as `recentKillsForSystem`.

---

### ZkbRateLimitError
Error thrown when zKillboard responds with a rate-limit status.

---

### ZkbHttpError
Error thrown for non-OK, non-rate-limit zKillboard responses.
