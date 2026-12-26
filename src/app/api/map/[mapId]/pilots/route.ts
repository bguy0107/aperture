import 'server-only';
import { type NextRequest } from 'next/server';
import { z } from 'zod';
import { getSession } from '@/lib/session';
import { addPilots, removePilots, setPilotShip } from '@/lib/map/mutations/pilots';
import { resolvePilotList, TooManyNamesError } from '@/lib/pilots/resolvePilots';
import { withApiMetrics } from '@/lib/metrics/httpInstrumentation';
import { requireMapMutate } from '../../utils';

/**
 * POST /api/map/[mapId]/pilots   — list the pilots in a pasted Local member list.
 * PATCH /api/map/[mapId]/pilots  — set the ship one pilot is flying.
 * DELETE /api/map/[mapId]/pilots — take pilots off the list by id.
 *
 * Access: `map_update` right on the target map.
 */

const MAX_LIST_LENGTH = 100_000;
const MAX_REMOVED = 5000;
// One pilot's reports in a chain, at most one per system.
const MAX_UPDATED = 300;

const id = z.string().regex(/^\d{1,18}$/, 'Invalid id.');
const addBodySchema = z.object({
  mapSystemId: id,
  text: z.string().max(MAX_LIST_LENGTH, 'That list is too long.'),
});
const shipBodySchema = z.object({
  pilotIds: z.array(id).max(MAX_UPDATED),
  shipTypeId: z.number().int().positive().max(2_147_483_647).nullable(),
});
const removeBodySchema = z.object({ pilotIds: z.array(id).max(MAX_REMOVED) });

export const runtime = 'nodejs';

type Context = { params: Promise<{ mapId: string }> };

function invalid(error: z.ZodError): Response {
  return Response.json(
    { ok: false, error: error.issues[0]?.message ?? 'Invalid input.' },
    { status: 400 },
  );
}

export const POST = withApiMetrics('/api/map/:mapId/pilots', async function POST(
  request: NextRequest,
  { params }: Context,
) {
  const session = await getSession();
  const guard = await requireMapMutate((await params).mapId, session, 'map_update');
  if (!guard.ok) {
    return Response.json({ ok: false, error: guard.error }, { status: guard.status });
  }

  const parsed = addBodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return invalid(parsed.error);

  let resolved;
  try {
    resolved = await resolvePilotList(parsed.data.text);
  } catch (err) {
    if (err instanceof TooManyNamesError) {
      return Response.json(
        { ok: false, error: 'That list has too many names to add at once.' },
        { status: 400 },
      );
    }
    return Response.json(
      { ok: false, error: 'Pilot names can’t be looked up right now. Try again shortly.' },
      { status: 502 },
    );
  }

  const result = await addPilots({
    mapId: guard.mapId,
    mapSystemId: BigInt(parsed.data.mapSystemId),
    characterId: guard.characterId,
    pilots: resolved.pilots,
  });
  if (!result.ok) return Response.json(result, { status: 400 });
  return Response.json({
    ok: true,
    data: { payloads: result.data, notFound: resolved.notFound },
  });
});

export const PATCH = withApiMetrics('/api/map/:mapId/pilots', async function PATCH(
  request: NextRequest,
  { params }: Context,
) {
  const session = await getSession();
  const guard = await requireMapMutate((await params).mapId, session, 'map_update');
  if (!guard.ok) {
    return Response.json({ ok: false, error: guard.error }, { status: guard.status });
  }

  const parsed = shipBodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return invalid(parsed.error);

  const result = await setPilotShip({
    mapId: guard.mapId,
    characterId: guard.characterId,
    pilotIds: parsed.data.pilotIds.map(BigInt),
    shipTypeId: parsed.data.shipTypeId,
  });
  return Response.json(result, { status: result.ok ? 200 : 400 });
});

export const DELETE = withApiMetrics('/api/map/:mapId/pilots', async function DELETE(
  request: NextRequest,
  { params }: Context,
) {
  const session = await getSession();
  const guard = await requireMapMutate((await params).mapId, session, 'map_update');
  if (!guard.ok) {
    return Response.json({ ok: false, error: guard.error }, { status: guard.status });
  }

  const parsed = removeBodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return invalid(parsed.error);

  const result = await removePilots({
    mapId: guard.mapId,
    characterId: guard.characterId,
    pilotIds: parsed.data.pilotIds.map(BigInt),
  });
  return Response.json(result, { status: result.ok ? 200 : 400 });
});
