import 'server-only';
import { characterDanger, ZkbRateLimitError } from '@/lib/integrations/zkb';
import { cachedByCharacter, pacedZkbRequest } from '@/lib/pilots/zkbRequests';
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

const cachedDanger = cachedByCharacter(
  (id: number) => pacedZkbRequest(() => characterDanger(id)),
  { ttlMs: apertureConfig.PILOT_DANGER_TTL_MS, max: apertureConfig.PILOT_DANGER_CACHE_MAX },
);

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
