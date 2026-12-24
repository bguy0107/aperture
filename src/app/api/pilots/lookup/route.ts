import 'server-only';
import { type NextRequest } from 'next/server';
import { z } from 'zod';
import { getSession } from '@/lib/session';
import { withApiMetrics } from '@/lib/metrics/httpInstrumentation';
import { resolvePilotList, TooManyNamesError } from '@/lib/pilots/resolvePilots';

/**
 * POST /api/pilots/lookup — resolve a pasted chat member list to pilots.
 * Reads public ESI data only and stores nothing; any
 * signed-in character may call it.
 */

export const runtime = 'nodejs';

const MAX_LIST_LENGTH = 500_000;

const bodySchema = z.object({
  text: z.string().max(MAX_LIST_LENGTH, 'That list is too long.'),
});

export const POST = withApiMetrics('/api/pilots/lookup', async function POST(request: NextRequest) {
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

  try {
    return Response.json({ ok: true, data: await resolvePilotList(parsed.data.text) });
  } catch (err) {
    if (err instanceof TooManyNamesError) {
      return Response.json(
        { ok: false, error: 'That list has too many names to look up at once.' },
        { status: 400 },
      );
    }
    return Response.json(
      { ok: false, error: 'Pilot lookup is unavailable right now. Try again shortly.' },
      { status: 502 },
    );
  }
});
