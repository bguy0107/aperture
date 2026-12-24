'use client';

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { usePresenceForMap } from '@/components/map/MapPresenceContext';
import { useFollowedCharacter, writeFollowedCharacter } from '@/lib/followCharacterPrefs';

interface MapActiveCharContextValue {
  activeCharId: number | null;
  activeCharSystemId: number | null;
  locatedChars: { id: number; name: string; systemId: number }[];
  setPickedCharId: (id: number | null) => void;
  /** The character the map selection follows, or null when follow is off. `systemId` is null while they are offline. */
  followedChar: { id: number; name: string; systemId: number | null } | null;
  setFollowedCharId: (id: number | null) => void;
}

const MapActiveCharContext = createContext<MapActiveCharContextValue | null>(null);

export function MapActiveCharProvider({
  mapId,
  viewerCharacters,
  mainCharacterId,
  children,
}: {
  mapId: string;
  viewerCharacters: { id: number; name: string }[];
  mainCharacterId: number | null;
  children: ReactNode;
}) {
  const [pickedCharId, setPicked] = useState<number | null>(null);
  const followedCharId = useFollowedCharacter(mapId);
  const presence = usePresenceForMap();

  const viewerIds = useMemo(() => new Set(viewerCharacters.map((c) => c.id)), [viewerCharacters]);

  const locatedByChar = useMemo(() => {
    const m = new Map<number, number>();
    for (const p of presence) if (viewerIds.has(p.characterId)) m.set(p.characterId, p.systemId);
    return m;
  }, [presence, viewerIds]);

  const locatedChars = useMemo(
    () =>
      viewerCharacters.flatMap((c) => {
        const systemId = locatedByChar.get(c.id);
        return systemId === undefined ? [] : [{ ...c, systemId }];
      }),
    [viewerCharacters, locatedByChar],
  );

  const followedChar = useMemo(() => {
    const char = viewerCharacters.find((c) => c.id === followedCharId);
    return char ? { ...char, systemId: locatedByChar.get(char.id) ?? null } : null;
  }, [viewerCharacters, followedCharId, locatedByChar]);

  const setFollowedCharId = useCallback(
    (id: number | null) => {
      // Keeps the followed pilot active once follow is turned off.
      if (id === null) setPicked(followedCharId);
      writeFollowedCharacter(mapId, id);
    },
    [mapId, followedCharId],
  );

  const setPickedCharId = useCallback(
    (id: number | null) => {
      setPicked(id);
      if (followedChar !== null && id !== null) writeFollowedCharacter(mapId, id);
    },
    [mapId, followedChar],
  );

  const activeCharId = useMemo(() => {
    if (followedChar?.systemId != null) return followedChar.id;
    if (pickedCharId != null && locatedByChar.has(pickedCharId)) return pickedCharId;
    if (mainCharacterId != null && locatedByChar.has(mainCharacterId)) return mainCharacterId;
    return locatedChars[0]?.id ?? null;
  }, [followedChar, pickedCharId, locatedByChar, mainCharacterId, locatedChars]);

  const activeCharSystemId =
    activeCharId != null ? (locatedByChar.get(activeCharId) ?? null) : null;

  const value = useMemo(
    () => ({
      activeCharId,
      activeCharSystemId,
      locatedChars,
      setPickedCharId,
      followedChar,
      setFollowedCharId,
    }),
    [
      activeCharId,
      activeCharSystemId,
      locatedChars,
      setPickedCharId,
      followedChar,
      setFollowedCharId,
    ],
  );

  return <MapActiveCharContext.Provider value={value}>{children}</MapActiveCharContext.Provider>;
}

export function useMapActiveChar(): MapActiveCharContextValue {
  const ctx = useContext(MapActiveCharContext);
  if (!ctx) throw new Error('useMapActiveChar must be used inside MapActiveCharProvider');
  return ctx;
}
