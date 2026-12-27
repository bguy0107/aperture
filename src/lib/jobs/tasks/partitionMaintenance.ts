import { and, eq, lt, sql } from 'drizzle-orm';
import { apertureConfig } from '../../../../aperture.config';
import { db } from '@/db/client';
import { apJobRun } from '@/db/schema';
import { withInstrumentation } from '../withInstrumentation';
import type { JobModule } from '../registry';

/**
 * Daily `partman.run_maintenance(p_analyze := false)` keeping the
 * partitioned tables happy:
 *
 *   - `ap_map_event` (monthly partitions, no retention) — pre-creates upcoming
 *     month partitions per the `premake` config so the next inserter doesn't
 *     stall on a missing range.
 *   - `ap_system_stats` (daily partitions, 60-day retention via migration
 *     0008) — same premake pre-creation, plus detaches+drops partitions whose
 *     range is older than the retention window.
 *
 * Cron slot `'5 4 * * *'` (04:05 UTC) is well outside the 11:00 EVE downtime
 * window and avoids the :00/:15/:30 contention with the other jobs.
 * Calling `run_maintenance` with no parent argument runs maintenance across
 * every row in `partman.part_config`; we keep the call boundary that simple so
 * future partitioned tables (sov, intel) are picked up automatically when their
 * own migration adds a `part_config` row.
 *
 * `skyhook-refresh` rows in `ap_job_run` are kept for less time than the table's
 * partitions, so they are deleted here by name.
 */

const NAME = 'partition-maintenance';

async function maintain(): Promise<{ durationMs: number; skyhookRunsDeleted: number }> {
  const started = Date.now();
  await db.execute(sql`SELECT partman.run_maintenance(p_analyze := false)`);
  const { rowCount } = await db
    .delete(apJobRun)
    .where(
      and(
        eq(apJobRun.name, 'skyhook-refresh'),
        lt(
          apJobRun.startedAt,
          sql`now() - make_interval(days => ${apertureConfig.SKYHOOK_RUN_RETENTION_DAYS})`,
        ),
      ),
    );
  return { durationMs: Date.now() - started, skyhookRunsDeleted: rowCount ?? 0 };
}

export const partitionMaintenance: JobModule = {
  name: NAME,
  cron: '5 4 * * *',
  run: withInstrumentation(NAME, maintain),
};
