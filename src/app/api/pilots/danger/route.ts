import 'server-only';
import { type NextRequest } from 'next/server';
import { z } from 'zod';
import { getSession } from '@/lib/session';
import { withApiMetrics } from '@/lib/metrics/httpInstrumentation';
import { dangerForPilots } from '@/lib/pilots/danger';
import { apertureConfig } from '../../../../../aperture.config';

/**
 * POST /api/pilots/danger — zKillboard danger ratings for a batch of
 * characters. Public data; any signed-in character may call it.
 */

export const runtime = 'nodejs';

const bodySchema = z.object({
  characterIds: z.array(z.number().int().positive()).max(apertureConfig.PILOT_DANGER_BATCH),
});

export const POST = withApiMetrics('/api/pilots/danger', async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session?.characterId) {
    return Response.json({ ok: false, error: 'You must be signed in.' }, { status: 401 });
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return Response.json({ ok: false, error: 'Invalid JSON.' }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) {
    return Response.json(
      { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid input.' },
      { status: 400 },
    );
  }

  return Response.json({ ok: true, data: await dangerForPilots(parsed.data.characterIds) });
});
