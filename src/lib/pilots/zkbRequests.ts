import 'server-only';
import { ZkbRateLimitError } from '@/lib/integrations/zkb';
import { apertureConfig } from '../../../aperture.config';

let nextSlotAt = 0;
let blockedUntil = 0;

/**
 * Run one zKillboard request in the next free slot. Slots are spaced across the
 * whole process, and a rate limit fails every request until it has passed.
 */
export async function pacedZkbRequest<T>(request: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const slot = Math.max(now, nextSlotAt);
  nextSlotAt = slot + apertureConfig.PILOT_DANGER_SPACING_MS;
  if (slot > now) await new Promise((resolve) => setTimeout(resolve, slot - now));

  if (Date.now() < blockedUntil) throw new ZkbRateLimitError(null);
  try {
    return await request();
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

/**
 * Cache `load` per character for `ttlMs`, keeping at most `max` characters.
 * Failures are not kept.
 */
export function cachedByCharacter<T>(
  load: (characterId: number) => Promise<T>,
  { ttlMs, max }: { ttlMs: number; max: number },
): (characterId: number) => Promise<T> {
  const cache = new Map<number, { value: Promise<T>; expiresAt: number }>();
  return (id) => {
    const now = Date.now();
    const hit = cache.get(id);
    if (hit && hit.expiresAt > now) return hit.value;

    // Caching the promise lets two people looking at one pilot share a request.
    const value = load(id);
    cache.delete(id);
    cache.set(id, { value, expiresAt: now + ttlMs });
    if (cache.size > max) cache.delete(cache.keys().next().value!);
    value.catch(() => {
      if (cache.get(id)?.value === value) cache.delete(id);
    });
    return value;
  };
}
