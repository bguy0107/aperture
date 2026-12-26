'use client';

import { CombatPopup, TopShipFact, killsAndLosses } from '@/components/sidebar/CombatPopup';
import { ccpImageUrl } from '@/lib/integrations/links';
import { formatAgoFromMs } from '@/lib/map/relativeTime';
import { fetchPilotCombatOnServer } from '@/lib/pilots/client';
import { cn } from '@/lib/utils';
import type { PilotMatch } from '@/types';

export function PilotPopup({
  pilot,
  shipName,
}: {
  pilot: PilotMatch;
  shipName: string | null;
}) {
  return (
    <CombatPopup
      name={pilot.name}
      fetchData={() => fetchPilotCombatOnServer(pilot.characterId)}
      trigger={
        <button
          type="button"
          className="flex min-w-0 flex-1 cursor-default items-center gap-2 rounded-sm text-left hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/40"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ccpImageUrl('characters', pilot.characterId, 'portrait', 64)}
            alt=""
            loading="lazy"
            className="size-6 shrink-0 rounded-sm bg-muted"
          />
          <span className="min-w-0 flex-1 truncate">{pilot.name}</span>
          <span
            title={`Current ship: ${shipName ?? 'Unknown'}`}
            className={cn(
              'max-w-1/2 shrink-0 truncate pr-1',
              shipName === null && 'text-muted-foreground',
            )}
          >
            {shipName ?? 'Unknown'}
          </span>
        </button>
      }
    >
      {({ topShip, wormholeKillmails, lastKillAt }, loadedAt) => (
        <>
          <TopShipFact
            ship={topShip}
            detail={`${topShip?.uses} of last ${killsAndLosses(wormholeKillmails)}`}
          />
          <div>
            <dt className="text-muted-foreground">Last recorded kill</dt>
            <dd>
              {lastKillAt ? (
                <>
                  {formatAgoFromMs(loadedAt - Date.parse(lastKillAt), 'long')}{' '}
                  <span className="text-muted-foreground">({lastKillAt.slice(0, 10)})</span>
                </>
              ) : (
                'No kills on record'
              )}
            </dd>
          </div>
        </>
      )}
    </CombatPopup>
  );
}
