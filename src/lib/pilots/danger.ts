import 'server-only';
import { characterDanger, ZkbRateLimitError } from '@/lib/integrations/zkb';
import { apertureConfig } from '../../../aperture.config';

export type PilotDangerResult = {
  /**
   * zKillboard danger by character id: 0 (snuggly) to 100 (dangerous), null for
   * a pilot with no record. A pilot whose request failed is absent.
   */
  danger: Record<number, number | null>;
  /** zKillboard asked us to slow down, so asking for more now is pointless. */
  rateLimited: boolean;
};

const cache = new Map<number, { rating: Promise<number | null>; expiresAt: number }>();
let nextSlotAt = 0;
let blockedUntil = 0;

/**
 * Danger ratings for a batch of pilots. zKillboard only serves stats one
 * character at a time, so requests are spaced out across the whole instance and
 * ratings are cached in process. One pilot's failure never fails the batch.
 */
export async function dangerForPilots(characterIds: number[]): Promise<PilotDangerResult> {
  const result: PilotDangerResult = { danger: {}, rateLimited: false };
  await Promise.all(
    characterIds.map(async (id) => {
      try {
        result.danger[id] = await cachedDanger(id);
      } catch (err) {
        if (err instanceof ZkbRateLimitError) result.rateLimited = true;
      }
    }),
  );
  return result;
}

function cachedDanger(id: number): Promise<number | null> {
  const now = Date.now();
  const hit = cache.get(id);
  if (hit && hit.expiresAt > now) return hit.rating;

  // Caching the promise lets two people pasting the same Local share a request.
  const rating = pacedDanger(id);
  cache.delete(id);
  cache.set(id, { rating, expiresAt: now + apertureConfig.PILOT_DANGER_TTL_MS });
  if (cache.size > apertureConfig.PILOT_DANGER_CACHE_MAX) {
    cache.delete(cache.keys().next().value!);
  }
  rating.catch(() => {
    if (cache.get(id)?.rating === rating) cache.delete(id);
  });
  return rating;
}

async function pacedDanger(id: number): Promise<number | null> {
  const now = Date.now();
  const slot = Math.max(now, nextSlotAt);
  nextSlotAt = slot + apertureConfig.PILOT_DANGER_SPACING_MS;
  if (slot > now) await new Promise((resolve) => setTimeout(resolve, slot - now));

  if (Date.now() < blockedUntil) throw new ZkbRateLimitError(null);
  try {
    return await characterDanger(id);
  } catch (err) {
    if (err instanceof ZkbRateLimitError) {
      const wait = err.retryAfterSeconds
        ? err.retryAfterSeconds * 1000
        : apertureConfig.PILOT_DANGER_BACKOFF_MS;
      blockedUntil = Math.max(blockedUntil, Date.now() + wait);
    }
    throw err;
  }
}
