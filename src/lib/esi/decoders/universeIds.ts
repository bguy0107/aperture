import { z } from 'zod';

/**
 * `getUniverseIds` → `PostUniverseIds`. Exact-match names → ids, grouped by
 * category; a category with no match is absent. Only characters are decoded.
 */
export const universeIdsSchema = z.object({
  characters: z.array(z.object({ id: z.number().int(), name: z.string() })).optional(),
});

export type EsiUniverseIds = z.infer<typeof universeIdsSchema>;
