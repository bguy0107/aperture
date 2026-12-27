import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { apertureConfig } from '../../../../aperture.config';
import { db } from '@/db/client';
import { apMap, apMapPilot } from '@/db/schema';
import { commitMapEvent } from '@/lib/map/mutations/core';
import { withInstrumentation } from '../withInstrumentation';
import type { JobModule } from '../registry';

/**
 * Pilot-reap cron: delete `ap_map_pilot` rows not reported again within
 * `PILOT_RETENTION_HOURS`, on maps that are not soft-deleted. Each batch is one
 * `pilot.removed` event, so open tabs drop the pilots as they would for a user's
 * removal.
 */

const NAME = 'pilot-reap';

// Keeps each `pilot.removed` payload under the 8 KB `pg_notify` ceiling.
const IDS_PER_EVENT = 300;

function reapDue() {
  return sql`${apMapPilot.lastReportedAt} < now() - make_interval(hours => ${apertureConfig.PILOT_RETENTION_HOURS})`;
}

async function reap(): Promise<{ deleted: number; failed: number }> {
  const maps = await db
    .selectDistinct({ mapId: apMapPilot.mapId })
    .from(apMapPilot)
    .innerJoin(apMap, eq(apMapPilot.mapId, apMap.id))
    .where(and(reapDue(), isNull(apMap.deletedAt)));

  let deleted = 0;
  let failed = 0;
  for (const { mapId } of maps) {
    for (;;) {
      // A locked row is being changed right now; it waits for the next run.
      const due = await db.transaction(async (tx) => {
        const rows = await tx
          .select({ id: apMapPilot.id })
          .from(apMapPilot)
          .where(and(eq(apMapPilot.mapId, mapId), reapDue()))
          .limit(IDS_PER_EVENT)
          .for('update', { skipLocked: true });
        if (rows.length === 0) return 0;
        const ids = rows.map((row) => row.id);
        await commitMapEvent({
          mapId,
          characterId: null,
          kind: 'pilot.removed',
          tx,
          mutate: async () => {
            await tx.delete(apMapPilot).where(inArray(apMapPilot.id, ids));
            return { ids: ids.map(String) };
          },
        });
        return ids.length;
      }).catch(() => null);
      if (due === null) failed += 1;
      else deleted += due;
      if (due === null || due < IDS_PER_EVENT) break;
    }
  }

  return { deleted, failed };
}

export const pilotReap: JobModule = {
  name: NAME,
  cron: '*/30 * * * *',
  run: withInstrumentation(NAME, reap),
};
