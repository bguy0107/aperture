import 'server-only';
import { esiCall } from '@/lib/esi/client';
import { universeIdsSchema } from '@/lib/esi/decoders';

export type PilotMatch = { characterId: number; name: string };

export type PilotLookupResult = {
  /** Pilots in list order, each once. */
  pilots: PilotMatch[];
  /** Pasted names that match no character. */
  notFound: string[];
};

/** Thrown when a list holds more distinct names than one lookup may resolve. */
export class TooManyNamesError extends Error {}

// `PostUniverseIds` caps the request body at 500 names of 100 characters, and
// one oversized entry fails the whole batch.
const IDS_CHUNK = 500;
const MAX_NAME_LENGTH = 100;
const MAX_NAMES = 1000;

/**
 * Resolve a pasted chat member list, one name per line, to pilots. Matching is
 * exact on the whole name (case-insensitive) through ESI's public name lookup,
 * so no character token is involved. Throws the underlying ESI error for the
 * route to translate.
 */
export async function resolvePilotList(text: string): Promise<PilotLookupResult> {
  const names = new Map<string, string>();
  for (const line of text.split(/\r?\n/)) {
    const name = line.trim();
    if (name && !names.has(name.toLowerCase())) names.set(name.toLowerCase(), name);
  }
  if (names.size > MAX_NAMES) throw new TooManyNamesError();

  const searchable = [...names.values()].filter((name) => name.length <= MAX_NAME_LENGTH);
  const byName = new Map<string, PilotMatch>();
  for (let i = 0; i < searchable.length; i += IDS_CHUNK) {
    const found = await esiCall('getUniverseIds', {
      schema: universeIdsSchema,
      body: searchable.slice(i, i + IDS_CHUNK),
    });
    for (const c of found.characters ?? []) {
      byName.set(c.name.toLowerCase(), { characterId: c.id, name: c.name });
    }
  }

  const result: PilotLookupResult = { pilots: [], notFound: [] };
  for (const [key, name] of names) {
    const match = byName.get(key);
    if (match) result.pilots.push(match);
    else result.notFound.push(name);
  }
  return result;
}
