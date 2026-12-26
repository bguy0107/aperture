import 'server-only';
import { type NextRequest } from 'next/server';
import { withApiMetrics } from '@/lib/metrics/httpInstrumentation';
import { combatForGroup } from '@/lib/pilots/combat';
import { combatResponse } from '../../../../combatResponse';

/**
 * GET /api/pilots/groups/[kind]/[id]/combat — busiest system and most used
 * wormhole ship of a corporation or alliance. Public data; any signed-in
 * character may call it.
 */

export const runtime = 'nodejs';

export const GET = withApiMetrics('/api/pilots/groups/:kind/:id/combat', async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ kind: string; id: string }> },
) {
  const { kind, id } = await params;
  if (kind !== 'corporation' && kind !== 'alliance') {
    return Response.json({ ok: false, error: 'Not found.' }, { status: 404 });
  }
  return combatResponse(id, combatForGroup[kind]);
});
