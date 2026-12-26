import 'server-only';
import { ZkbRateLimitError } from '@/lib/integrations/zkb';
import { getSession } from '@/lib/session';

/** Answer a signed-in caller with `load(id)`, for the routes that summarise zKillboard activity. */
export async function combatResponse<T>(
  id: string,
  load: (id: number) => Promise<T>,
): Promise<Response> {
  const session = await getSession();
  if (!session?.characterId) {
    return Response.json({ ok: false, error: 'You must be signed in.' }, { status: 401 });
  }
  if (!/^[1-9]\d{0,14}$/.test(id)) {
    return Response.json({ ok: false, error: 'Invalid id.' }, { status: 400 });
  }

  try {
    return Response.json({ ok: true, data: await load(Number(id)) });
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
}
