import 'server-only';
import { type NextRequest } from 'next/server';
import { z } from 'zod';
import { withApiMetrics } from '@/lib/metrics/httpInstrumentation';
import { skyhooksNear } from '@/lib/map/skyhooks';
import { MAX_SKYHOOK_RANGE } from '@/lib/map/skyhookRange';
import { getSession } from '@/lib/session';

/**
 * GET /api/system/[systemId]/skyhooks?jumps=
 *
 * Raidable skyhooks within `jumps` gate jumps of a system. Public universe data,
 * not map-scoped.
 *
 * Access: any logged-in character.
 */

export const runtime = 'nodejs';

const paramsSchema = z.object({ systemId: z.coerce.number().int().positive() });
const querySchema = z.object({ jumps: z.coerce.number().int().min(0).max(MAX_SKYHOOK_RANGE) });

export const GET = withApiMetrics('/api/system/:systemId/skyhooks', async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ systemId: string }> },
) {
  const session = await getSession();
  if (!session?.characterId) {
    return Response.json({ ok: false, error: 'Unauthorized.' }, { status: 401 });
  }

  const parsedParams = paramsSchema.safeParse(await params);
  if (!parsedParams.success) {
    return Response.json({ ok: false, error: 'Invalid system.' }, { status: 400 });
  }
  const parsedQuery = querySchema.safeParse({
    jumps: request.nextUrl.searchParams.get('jumps') ?? undefined,
  });
  if (!parsedQuery.success) {
    return Response.json({ ok: false, error: 'Invalid query.' }, { status: 400 });
  }

  try {
    const data = await skyhooksNear(parsedParams.data.systemId, parsedQuery.data.jumps);
    return Response.json({ ok: true, data });
  } catch {
    return Response.json({ ok: false, error: 'Failed to load skyhooks.' }, { status: 500 });
  }
});
