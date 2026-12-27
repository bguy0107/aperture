import 'server-only';
import { withApiMetrics } from '@/lib/metrics/httpInstrumentation';
import { requestSkyhookRefresh } from '@/lib/map/skyhooks';
import { getSession } from '@/lib/session';

/**
 * POST /api/skyhooks/refresh
 *
 * Refresh the raidable-skyhook feed from ESI and wait for it. One cooldown is
 * shared by the whole instance.
 *
 * Access: any logged-in character.
 */

export const runtime = 'nodejs';

const ERRORS = {
  failed: { status: 502, error: 'EVE’s skyhook feed can’t be reached right now. Try again in a minute.' },
  pending: { status: 504, error: 'The skyhook refresh is taking longer than usual.' },
};

export const POST = withApiMetrics('/api/skyhooks/refresh', async function POST() {
  const session = await getSession();
  if (!session?.characterId) {
    return Response.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });
  }

  try {
    const outcome = await requestSkyhookRefresh();
    if (outcome === 'refreshed') return Response.json({ ok: true, data: null });
    const { status, error } = ERRORS[outcome];
    return Response.json({ ok: false, error }, { status });
  } catch {
    return Response.json({ ok: false, error: 'Failed to refresh skyhooks.' }, { status: 500 });
  }
});
