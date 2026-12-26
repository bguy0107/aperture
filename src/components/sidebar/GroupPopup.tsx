'use client';

import type { ReactElement } from 'react';
import { CombatPopup, TopShipFact, killsAndLosses } from '@/components/sidebar/CombatPopup';
import { fetchGroupCombatOnServer } from '@/lib/pilots/client';
import type { PilotGroup } from '@/types';

export function GroupPopup({
  group,
  name,
  trigger,
}: {
  group: PilotGroup;
  name: string;
  trigger: ReactElement;
}) {
  return (
    <CombatPopup
      name={name}
      fetchData={() => fetchGroupCombatOnServer(group.kind, group.id)}
      trigger={trigger}
    >
      {({ topSystem, killmails, since, topShip, wormholeKillmails }) => (
        <>
          <div>
            <dt className="text-muted-foreground">Most active system</dt>
            {topSystem ? (
              <dd>
                <span className="font-medium">{topSystem.name}</span>
                {topSystem.security ? ` (${topSystem.security})` : null}
                <span className="block text-muted-foreground">
                  {topSystem.killmails} of last {killsAndLosses(killmails)}, since{' '}
                  {since?.slice(0, 10)}
                </span>
              </dd>
            ) : (
              <dd>No kills or losses on record</dd>
            )}
          </div>
          <TopShipFact
            ship={topShip}
            detail={`Flown ${topShip?.uses === 1 ? 'once' : `${topShip?.uses} times`} in last ${killsAndLosses(wormholeKillmails)}`}
          />
        </>
      )}
    </CombatPopup>
  );
}
