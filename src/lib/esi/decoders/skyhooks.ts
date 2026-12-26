import { z } from 'zod';

/** `getRaidableSkyhooks` → skyhooks whose theft window is open or opens shortly. */
export const raidableSkyhooksSchema = z.object({
  skyhooks: z.array(
    z.object({
      planet_id: z.number().int(),
      solar_system_id: z.number().int(),
      theft_vulnerability: z.object({
        start: z.iso.datetime({ offset: true }),
        end: z.iso.datetime({ offset: true }),
      }),
    }),
  ),
});

export type EsiRaidableSkyhooks = z.infer<typeof raidableSkyhooksSchema>;

/** `getUniversePlanet`, limited to the fields we store. */
export const universePlanetSchema = z.object({
  planet_id: z.number().int(),
  system_id: z.number().int(),
  name: z.string(),
  type_id: z.number().int(),
});

export type EsiUniversePlanet = z.infer<typeof universePlanetSchema>;
