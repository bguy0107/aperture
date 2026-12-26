import 'server-only';
import { getSession } from '@/lib/session';
import { listShips } from '@/lib/eve/shipTypes';
import { withApiMetrics } from '@/lib/metrics/httpInstrumentation';

/**
 * GET /api/reference/ships
 * Every ship players can fly. Static reference data — not map-scoped, so any
 * signed-in character may read it; 401 when logged out.
 */

export const runtime = 'nodejs';

export const GET = withApiMetrics('/api/reference/ships', async function GET() {
  const session = await getSession();
  if (!session?.characterId) {
    return Response.json({ ok: false, error: 'Not authenticated.' }, { status: 401 });
  }

  return Response.json({ ok: true, data: await listShips() });
});
