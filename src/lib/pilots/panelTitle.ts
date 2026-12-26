import { homeBranchHead } from '@/lib/map/subchainGraph';
import type { MapConnectionEdge, MapSystemNode } from '@/types';

/**
 * The Pilot Intel panel's title, naming the selected system's chain by the
 * auto-tag of the system it starts from. Null when there is no chain to name.
 */
export function pilotIntelTitle(args: {
  systems: MapSystemNode[];
  connections: MapConnectionEdge[];
  homeMapSystemId: string | null;
  mapSystemId: string | null;
}): string | null {
  const { systems, connections, homeMapSystemId, mapSystemId } = args;
  if (mapSystemId === null) return null;
  if (mapSystemId === homeMapSystemId) return 'Pilot Intel of Pilots in Home';
  const headId = homeBranchHead({
    systems,
    connections,
    homeId: homeMapSystemId,
    systemId: mapSystemId,
  });
  const tag = systems.find((s) => s.id === headId)?.tag;
  return tag ? `Pilot Intel of Pilots in ${tag} Chain` : null;
}
