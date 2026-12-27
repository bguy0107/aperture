import 'server-only';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { db } from '@/db/client';
import { apMapPilot, apMapSystem } from '@/db/schema';
import { findShip } from '@/lib/eve/shipTypes';
import type { MapEventPatch, MapEventPayload } from '@/lib/realtime/protocol';
import type { PilotMatch } from '@/lib/pilots/resolvePilots';
import { commitMapEvent } from './core';

/**
 * Pilots reported from Local. One paste or clear can name hundreds, so each is
 * split over several events under one transaction: a single event would breach
 * the 8 KB `pg_notify` ceiling, which rolls the insert back.
 */

const PILOTS_PER_EVENT = 40;
const IDS_PER_EVENT = 300;

/** What the add route returns: the committed events, plus names that match no character. */
export type AddPilotsResult = { payloads: MapEventPayload[]; notFound: string[] };

type PilotMutationResult = { ok: true; data: MapEventPayload[] } | { ok: false; error: string };

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

async function inTransaction(
  work: (tx: Parameters<Parameters<typeof db.transaction>[0]>[0]) => Promise<MapEventPayload[]>,
): Promise<PilotMutationResult> {
  try {
    return { ok: true, data: await db.transaction(work) };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Mutation failed.' };
  }
}

/**
 * List pilots in a system. Ones already listed there keep their row and ship, and
 * their retention clock restarts; events name those by id only. The system must
 * be on the map and visible.
 */
export function addPilots(input: {
  mapId: bigint;
  mapSystemId: bigint;
  characterId: bigint | null;
  pilots: PilotMatch[];
}): Promise<PilotMutationResult> {
  return inTransaction(async (tx) => {
    // Locked so a concurrent removal can't leave pilots behind on a hidden system,
    // and so two pastes into one system can't deadlock on each other's rows.
    const [system] = await tx
      .select({ id: apMapSystem.id })
      .from(apMapSystem)
      .where(
        and(
          eq(apMapSystem.id, input.mapSystemId),
          eq(apMapSystem.mapId, input.mapId),
          eq(apMapSystem.visible, true),
        ),
      )
      .for('no key update');
    if (!system) throw new Error('System not found on map.');
    if (input.pilots.length === 0) return [];

    const rows = await tx
      .insert(apMapPilot)
      .values(
        input.pilots.map((p) => ({
          mapId: input.mapId,
          mapSystemId: input.mapSystemId,
          eveCharacterId: BigInt(p.characterId),
          name: p.name,
        })),
      )
      .onConflictDoUpdate({
        target: [apMapPilot.mapSystemId, apMapPilot.eveCharacterId],
        set: { lastReportedAt: sql`now()` },
      })
      .returning({
        id: apMapPilot.id,
        eveCharacterId: apMapPilot.eveCharacterId,
        name: apMapPilot.name,
        // A row this statement inserted, rather than updated, has no xmax.
        added: sql<boolean>`xmax = 0`,
      });

    const mapSystemId = input.mapSystemId.toString();
    const added = rows
      .filter((row) => row.added)
      .map((row) => ({
        id: row.id.toString(),
        characterId: Number(row.eveCharacterId),
        name: row.name,
      }));
    const relisted = rows.filter((row) => !row.added).map((row) => row.id.toString());
    const patches: MapEventPatch<'pilot.added'>[] = [
      ...chunk(added, PILOTS_PER_EVENT).map((pilots) => ({ mapSystemId, pilots })),
      ...chunk(relisted, IDS_PER_EVENT).map((ids) => ({ mapSystemId, pilots: [], relisted: ids })),
    ];

    const payloads: MapEventPayload[] = [];
    for (const patch of patches) {
      const result = await commitMapEvent({
        mapId: input.mapId,
        characterId: input.characterId,
        kind: 'pilot.added',
        tx,
        mutate: async () => patch,
      });
      if (result.ok) payloads.push(result.data);
    }
    return payloads;
  });
}

/**
 * Set the ship one pilot is flying, on all of the given reports of them. Null
 * makes it unknown. Reports already naming that ship, or on another map, are
 * left alone.
 */
export async function setPilotShip(input: {
  mapId: bigint;
  characterId: bigint | null;
  pilotIds: bigint[];
  shipTypeId: number | null;
}): Promise<PilotMutationResult> {
  const { shipTypeId } = input;
  const ship = shipTypeId === null ? null : await findShip(shipTypeId);
  if (shipTypeId !== null && !ship) return { ok: false, error: 'That is not an EVE ship.' };

  return inTransaction(async (tx) => {
    if (input.pilotIds.length === 0) return [];
    const rows = await tx
      .update(apMapPilot)
      .set({ shipTypeId })
      .where(
        and(
          eq(apMapPilot.mapId, input.mapId),
          inArray(apMapPilot.id, input.pilotIds),
          sql`${apMapPilot.shipTypeId} is distinct from ${shipTypeId}`,
        ),
      )
      .returning({
        id: apMapPilot.id,
        eveCharacterId: apMapPilot.eveCharacterId,
        name: apMapPilot.name,
      });
    const [first] = rows;
    if (!first) return [];
    if (rows.some((row) => row.eveCharacterId !== first.eveCharacterId)) {
      throw new Error('A ship is set for one pilot at a time.');
    }

    const result = await commitMapEvent({
      mapId: input.mapId,
      characterId: input.characterId,
      kind: 'pilot.updated',
      tx,
      mutate: async () => ({
        ids: rows.map((row) => row.id.toString()),
        name: first.name,
        shipTypeId,
        shipName: ship?.name ?? null,
      }),
    });
    return result.ok ? [result.data] : [];
  });
}

/** Take pilots off the map by `ap_map_pilot.id`. Ids already gone, or on another map, are ignored. */
export function removePilots(input: {
  mapId: bigint;
  characterId: bigint | null;
  pilotIds: bigint[];
}): Promise<PilotMutationResult> {
  return inTransaction(async (tx) => {
    if (input.pilotIds.length === 0) return [];
    const rows = await tx
      .delete(apMapPilot)
      .where(and(eq(apMapPilot.mapId, input.mapId), inArray(apMapPilot.id, input.pilotIds)))
      .returning({ id: apMapPilot.id });

    const payloads: MapEventPayload[] = [];
    for (const batch of chunk(rows, IDS_PER_EVENT)) {
      const result = await commitMapEvent({
        mapId: input.mapId,
        characterId: input.characterId,
        kind: 'pilot.removed',
        tx,
        mutate: async () => ({ ids: batch.map((row) => row.id.toString()) }),
      });
      if (result.ok) payloads.push(result.data);
    }
    return payloads;
  });
}
