import { z } from 'zod';
import { apertureConfig } from '../../../aperture.config';

const ZKB_BASE = 'https://zkillboard.com';

export const zkbKillSchema = z
  .object({
    killmail_id: z.number().int(),
    killmail_time: z.string().optional(),
    solar_system_id: z.number().int().optional(),
    victim: z
      .object({
        character_id: z.number().int().optional(),
        corporation_id: z.number().int().optional(),
        alliance_id: z.number().int().optional(),
        ship_type_id: z.number().int().optional(),
      })
      .passthrough()
      .optional(),
    attackers: z.array(z.unknown()).optional(),
    zkb: z
      .object({
        hash: z.string().optional(),
        totalValue: z.number().optional(),
        locationID: z.number().optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough();

export const zkbRecentKillsSchema = z.array(zkbKillSchema);

export type ZkbKill = z.infer<typeof zkbKillSchema>;

/**
 * What zKillboard's per-system list endpoint actually returns for each kill:
 * the id, the ESI hash, and zkb-derived value. Victim / ship / time / attacker
 * count are *not* in this response — they come from the full ESI killmail,
 * which the `hash` unlocks (see `@/lib/map/killboard`).
 */
export type RecentKillSummary = {
  killmailId: number;
  hash: string | null;
  href: string;
  totalValue: number | null;
};

export class ZkbRateLimitError extends Error {
  constructor(public readonly retryAfterSeconds: number | null) {
    super('zKillboard rate limit reached');
    this.name = 'ZkbRateLimitError';
  }
}

export class ZkbHttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly body: string,
  ) {
    super(`zKillboard request failed: ${status}`);
    this.name = 'ZkbHttpError';
  }
}

export async function recentKillsForSystem(
  systemId: number,
  limit = 5,
): Promise<RecentKillSummary[]> {
  const body = await zkbGet(`/api/kills/solarSystemID/${systemId}/`);
  return zkbRecentKillsSchema
    .parse(body)
    .slice(0, limit)
    .map((kill) => ({
      killmailId: kill.killmail_id,
      hash: kill.zkb?.hash ?? null,
      href: `${ZKB_BASE}/kill/${kill.killmail_id}/`,
      totalValue: kill.zkb?.totalValue ?? null,
    }));
}

const zkbCharacterStatsSchema = z.object({
  dangerRatio: z.number().min(0).max(100).optional(),
  shipsDestroyed: z.number().optional(),
  shipsLost: z.number().optional(),
});

/**
 * zKillboard's danger rating for one character: 0 (snuggly) to 100 (dangerous),
 * or null when it has no kills or losses on record. The API leaves
 * `dangerRatio` out for a one-sided record, which the site shows as the
 * matching end of the scale. An id zKillboard has never seen comes back as a
 * 200 with an `error` body, which decodes as an empty record.
 */
export async function characterDanger(characterId: number): Promise<number | null> {
  const stats = zkbCharacterStatsSchema.parse(
    await zkbGet(`/api/stats/characterID/${characterId}/kills/`),
  );
  if (stats.dangerRatio !== undefined) return stats.dangerRatio;
  if (stats.shipsDestroyed) return 100;
  return stats.shipsLost ? 0 : null;
}

const zkbCombatantSchema = z.object({
  character_id: z.number().int().optional(),
  corporation_id: z.number().int().optional(),
  alliance_id: z.number().int().optional(),
  ship_type_id: z.number().int().optional(),
});

const zkbEntityKillmailsSchema = z.array(
  z.object({
    killmail_time: z.string(),
    solar_system_id: z.number().int(),
    victim: zkbCombatantSchema,
    attackers: z.array(zkbCombatantSchema),
  }),
);

/** A character, corporation or alliance to read killmails for. */
export type ZkbEntity = { type: 'character' | 'corporation' | 'alliance'; id: number };

/** One killmail from an entity's side; `shipTypeIds` holds what each of its pilots flew. */
export type EntityKillmail = { time: string; solarSystemId: number; shipTypeIds: number[] };

/**
 * An entity's newest page of killmails, newest first: `kills` anywhere, or kills
 * and losses together, either in `w-space` or in `all` space. zKillboard sends
 * these with the full ESI body, so no killmail lookups are needed.
 */
export async function recentKillmails(
  { type, id }: ZkbEntity,
  scope: 'kills' | 'w-space' | 'all',
): Promise<EntityKillmail[]> {
  const body = await zkbGet(
    `/api/${scope === 'all' ? '' : `${scope}/`}${type}ID/${id}/`,
    apertureConfig.ZKB_KILLMAILS_TIMEOUT_MS,
  );
  return zkbEntityKillmailsSchema
    .parse(body)
    .map((kill) => ({
      time: kill.killmail_time,
      solarSystemId: kill.solar_system_id,
      shipTypeIds: [kill.victim, ...kill.attackers].flatMap((c) =>
        c[`${type}_id`] === id && c.ship_type_id !== undefined ? [c.ship_type_id] : [],
      ),
    }))
    .sort((a, b) => Date.parse(b.time) - Date.parse(a.time));
}

async function zkbGet(
  path: string,
  timeoutMs: number = apertureConfig.INTEGRATION_REQUEST_TIMEOUT_MS,
): Promise<unknown> {
  const res = await fetch(`${ZKB_BASE}${path}`, {
    headers: {
      Accept: 'application/json',
      'User-Agent': apertureConfig.INTEGRATION_USER_AGENT,
    },
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (res.status === 420 || res.status === 429) {
    const retryAfter = Number(res.headers.get('retry-after'));
    throw new ZkbRateLimitError(Number.isFinite(retryAfter) ? retryAfter : null);
  }
  if (!res.ok) {
    throw new ZkbHttpError(res.status, await res.text());
  }

  return res.json();
}
