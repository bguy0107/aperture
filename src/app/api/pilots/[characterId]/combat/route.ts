import 'server-only';
import { type NextRequest } from 'next/server';
import { getSession } from '@/lib/session';
import { withApiMetrics } from '@/lib/metrics/httpInstrumentation';
import { ZkbRateLimitError } from '@/lib/integrations/zkb';
import { combatForPilot } from '@/lib/pilots/combat';

/**
 * GET /api/pilots/[characterId]/combat — most used wormhole ship and last kill.
 * Public data; any signed-in character may call it.
 */

export const runtime = 'nodejs';

export const GET = withApiMetrics('/api/pilots/:characterId/combat', async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ characterId: string }> },
) {
  const session = await getSession();
  if (!session?.characterId) {
    return Response.json({ ok: false, error: 'You must be signed in.' }, { status: 401 });
  }

  const { characterId } = await params;
  if (!/^[1-9]\d{0,14}$/.test(characterId)) {
    return Response.json({ ok: false, error: 'Invalid character id.' }, { status: 400 });
  }

  try {
    return Response.json({ ok: true, data: await combatForPilot(Number(characterId)) });
  } catch (err) {
    if (err instanceof ZkbRateLimitError) {
      return Response.json(
        { ok: false, error: 'zKillboard is busy. Try again in a minute.' },
        { status: 429 },
      );
    }
    return Response.json(
      { ok: false, error: 'zKillboard can’t be reached right now.' },
      { status: 502 },
    );
  }
});
