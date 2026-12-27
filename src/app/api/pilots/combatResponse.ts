import 'server-only';
import { ZodError } from 'zod';
import { ZkbHttpError, ZkbRateLimitError } from '@/lib/integrations/zkb';
import { logger } from '@/lib/log/logger';
import { getSession } from '@/lib/session';
import type { CombatResult } from '@/types';

type Failure = Extract<CombatResult<never>, { ok: false }> & { status: number };

/** Why `load` failed, in words for the popup. */
function describeFailure(err: unknown): Failure {
  const failure = (status: number, error: string, slow = false): Failure => ({
    ok: false,
    error,
    slow,
    status,
  });
  if (err instanceof ZkbRateLimitError) {
    return failure(429, 'zKillboard is limiting Aperture’s requests. Try again in a minute.');
  }
  if (err instanceof ZkbHttpError) {
    return err.status >= 500
      ? failure(502, `zKillboard is having problems (error ${err.status}).`, true)
      : failure(502, `zKillboard refused the request (error ${err.status}).`);
  }
  if (err instanceof Error && err.name === 'TimeoutError') {
    return failure(504, 'zKillboard took too long to answer.', true);
  }
  if (err instanceof ZodError || err instanceof SyntaxError) {
    return failure(502, 'zKillboard sent an answer Aperture can’t read.');
  }
  // What Node's fetch throws when it gets no response at all.
  if (err instanceof TypeError && err.message === 'fetch failed') {
    return failure(502, 'Aperture’s server can’t connect to zKillboard.');
  }
  return failure(500, 'Aperture couldn’t load this activity.');
}

/** The parts of an error that say what happened, for the log. */
function errorDetail(err: unknown) {
  if (!(err instanceof Error)) return { error: String(err) };
  const cause = err.cause instanceof Error ? err.cause.message : undefined;
  const body = err instanceof ZkbHttpError ? err.body.slice(0, 200) : undefined;
  return { error: `${err.name}: ${err.message}`.slice(0, 500), cause, body };
}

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
    const { status, ...body } = describeFailure(err);
    logger.warn('zkb.combat_failed', { id, reason: body.error, ...errorDetail(err) });
    return Response.json(body, { status });
  }
}
