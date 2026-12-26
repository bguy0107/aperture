'use client';

import { useState } from 'react';
import { PreviewCard } from '@base-ui/react/preview-card';
import { ccpImageUrl } from '@/lib/integrations/links';
import { formatAgoFromMs } from '@/lib/map/relativeTime';
import { fetchPilotCombatOnServer } from '@/lib/pilots/client';
import type { PilotCombat, PilotMatch } from '@/types';

type Loaded = { combat: PilotCombat; at: number };

export function PilotPopup({ pilot }: { pilot: PilotMatch }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function load() {
    if (loaded || loading) return;
    setLoading(true);
    setError(null);
    const response = await fetchPilotCombatOnServer(pilot.characterId);
    setLoading(false);
    if (response.ok) setLoaded({ combat: response.data, at: Date.now() });
    else setError(response.error);
  }

  return (
    <PreviewCard.Root onOpenChange={(open) => void (open && load())}>
      <PreviewCard.Trigger
        delay={300}
        render={<button type="button" />}
        className="flex min-w-0 flex-1 cursor-default items-center gap-2 rounded-sm text-left hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/40"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={ccpImageUrl('characters', pilot.characterId, 'portrait', 64)}
          alt=""
          loading="lazy"
          className="size-6 shrink-0 rounded-sm bg-muted"
        />
        <span className="truncate">{pilot.name}</span>
      </PreviewCard.Trigger>
      <PreviewCard.Portal>
        <PreviewCard.Positioner sideOffset={8} side="left" align="start" className="z-50">
          <PreviewCard.Popup className="flex w-64 flex-col gap-2 rounded-md border bg-popover p-3 text-xs text-popover-foreground shadow-md">
            <span className="font-medium">{pilot.name}</span>
            {loaded ? (
              <CombatSummary {...loaded} />
            ) : (
              <p className="text-muted-foreground">{error ?? 'Checking zKillboard…'}</p>
            )}
          </PreviewCard.Popup>
        </PreviewCard.Positioner>
      </PreviewCard.Portal>
    </PreviewCard.Root>
  );
}

function CombatSummary({ combat, at }: Loaded) {
  const { topShip, wormholeKillmails, lastKillAt } = combat;
  return (
    <dl className="flex flex-col gap-2">
      <div>
        <dt className="text-muted-foreground">Most used ship in wormholes</dt>
        {topShip ? (
          <dd className="mt-1 flex items-center gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={ccpImageUrl('types', topShip.typeId, 'icon', 64)}
              alt=""
              className="size-8 shrink-0 rounded-sm bg-muted"
            />
            <span className="min-w-0">
              <span className="block truncate font-medium">{topShip.name}</span>
              <span className="text-muted-foreground">
                {topShip.killmails} of last {wormholeKillmails}{' '}
                {wormholeKillmails === 1 ? 'kill or loss' : 'kills and losses'}
              </span>
            </span>
          </dd>
        ) : (
          <dd>No wormhole kills or losses</dd>
        )}
      </div>
      <div>
        <dt className="text-muted-foreground">Last recorded kill</dt>
        <dd>
          {lastKillAt ? (
            <>
              {formatAgoFromMs(at - Date.parse(lastKillAt), 'long')}{' '}
              <span className="text-muted-foreground">({lastKillAt.slice(0, 10)})</span>
            </>
          ) : (
            'No kills on record'
          )}
        </dd>
      </div>
    </dl>
  );
}
