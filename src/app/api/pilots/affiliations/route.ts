import 'server-only';
import { type NextRequest } from 'next/server';
import { z } from 'zod';
import { getSession } from '@/lib/session';
import { withApiMetrics } from '@/lib/metrics/httpInstrumentation';
import { affiliationsForPilots } from '@/lib/pilots/affiliations';
import { apertureConfig } from '../../../../../aperture.config';

/**
 * POST /api/pilots/affiliations — corporation and alliance of each character.
 * Public data; any signed-in character may call it.
 */

export const runtime = 'nodejs';

const bodySchema = z.object({
  characterIds: z.array(z.number().int().positive()).max(apertureConfig.PILOT_AFFILIATION_BATCH),
});

export const POST = withApiMetrics('/api/pilots/affiliations', async function POST(
  request: NextRequest,
) {
  const session = await getSession();
  if (!session?.characterId) {
    return Response.json({ ok: false, error: 'You must be signed in.' }, { status: 401 });
  }

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid input.' },
      { status: 400 },
    );
  }

  try {
    return Response.json({ ok: true, data: await affiliationsForPilots(parsed.data.characterIds) });
  } catch {
    return Response.json(
      { ok: false, error: 'Corporations and alliances can’t be looked up right now.' },
      { status: 502 },
    );
  }
});
