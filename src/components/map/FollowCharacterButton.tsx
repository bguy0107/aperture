'use client';

import { LocateFixed } from 'lucide-react';
import { Tooltip } from '@base-ui/react/tooltip';
import { Button } from '@/components/ui/button';
import { useMapActiveChar } from './MapActiveCharContext';

/**
 * Map-toolbar toggle that follows the active character: while on, the map
 * selects whichever system that pilot is in. Must sit inside
 * `MapActiveCharProvider`.
 */
export function FollowCharacterButton() {
  const { activeCharId, followedChar, setFollowedCharId } = useMapActiveChar();
  const following = followedChar !== null;

  const label = !following
    ? activeCharId === null
      ? 'Follow character: none of your characters is located on this map'
      : 'Follow the active character: panels switch to the system they are in'
    : followedChar.systemId === null
      ? `Following ${followedChar.name}, who is offline. Panels switch when they are back. Click to stop`
      : `Following ${followedChar.name}: panels switch to the system they are in. Click to stop`;

  return (
    <Tooltip.Root>
      <Tooltip.Trigger render={<span className="inline-flex" />}>
        <Button
          variant={following ? 'secondary' : 'ghost'}
          size="sm"
          aria-pressed={following}
          disabled={!following && activeCharId === null}
          onClick={() => setFollowedCharId(following ? null : activeCharId)}
        >
          <LocateFixed />
          {following ? 'Following' : 'Follow'}
        </Button>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Positioner sideOffset={4} side="bottom" align="center">
          <Tooltip.Popup className="z-50 max-w-[18rem] rounded-md border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-md">
            {label}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
