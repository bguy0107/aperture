import 'server-only';
import { type NextRequest } from 'next/server';
import { withApiMetrics } from '@/lib/metrics/httpInstrumentation';
import { combatForPilot } from '@/lib/pilots/combat';
import { combatResponse } from '../../combatResponse';

/**
 * GET /api/pilots/[characterId]/combat — most used wormhole ship and last kill.
 * Public data; any signed-in character may call it.
 */

export const runtime = 'nodejs';

export const GET = withApiMetrics('/api/pilots/:characterId/combat', async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ characterId: string }> },
) {
  return combatResponse((await params).characterId, combatForPilot);
});
