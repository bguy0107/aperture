'use client';

/**
 * Followed character: which of the viewer's pilots a map's selection follows.
 * Personal and device-local: one localStorage key per map, never sent to the
 * server. An open tab keeps its own choice, so two tabs on one map can follow
 * different pilots; the stored value is what the next page load starts from.
 */

import { useCallback, useSyncExternalStore } from 'react';

export const followedCharacterKey = (mapId: string) => `aperture:map:${mapId}:followed-character`;

const cache = new Map<string, number | null>();
const listeners = new Set<() => void>();

/** The followed character's id on this map, or null when follow is off. */
export function readFollowedCharacter(mapId: string): number | null {
  const cached = cache.get(mapId);
  if (cached !== undefined) return cached;
  let id: number | null = null;
  try {
    const parsed = Number(localStorage.getItem(followedCharacterKey(mapId)));
    if (Number.isSafeInteger(parsed) && parsed > 0) id = parsed;
  } catch {}
  cache.set(mapId, id);
  return id;
}

/** Follow a character on this map, or pass null to stop following. */
export function writeFollowedCharacter(mapId: string, characterId: number | null): void {
  cache.set(mapId, characterId);
  try {
    if (characterId === null) localStorage.removeItem(followedCharacterKey(mapId));
    else localStorage.setItem(followedCharacterKey(mapId), String(characterId));
  } catch {}
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Live followed character id for one map. Null on the server. */
export function useFollowedCharacter(mapId: string): number | null {
  const getSnapshot = useCallback(() => readFollowedCharacter(mapId), [mapId]);
  return useSyncExternalStore(subscribe, getSnapshot, () => null);
}
