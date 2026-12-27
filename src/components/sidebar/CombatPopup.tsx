'use client';

import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { PreviewCard } from '@base-ui/react/preview-card';
import { ccpImageUrl } from '@/lib/integrations/links';
import type { CombatResult, TopShip } from '@/types';
import { apertureConfig } from '../../../aperture.config';

export function CombatPopup<T>({
  name,
  trigger,
  fetchData,
  children,
}: {
  name: string;
  trigger: ReactElement;
  fetchData: () => Promise<CombatResult<T>>;
  children: (data: T, loadedAt: number) => ReactNode;
}) {
  const [loaded, setLoaded] = useState<{ data: T; at: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [slow, setSlow] = useState(false);
  const isOpen = useRef(false);
  useEffect(() => () => void (isOpen.current = false), []);

  async function load() {
    if (loaded || loading) return;
    setLoading(true);
    setError(null);
    const slowTimer = setTimeout(() => setSlow(true), apertureConfig.PILOT_COMBAT_SLOW_MS);
    let response = await fetchData();
    for (const pause of apertureConfig.PILOT_COMBAT_RETRY_MS) {
      if (response.ok || !response.slow) break;
      setSlow(true);
      await new Promise((resolve) => setTimeout(resolve, pause));
      // Nobody is looking any more; the next open starts over.
      if (!isOpen.current) break;
      response = await fetchData();
    }
    clearTimeout(slowTimer);
    setSlow(false);
    setLoading(false);
    if (response.ok) setLoaded({ data: response.data, at: Date.now() });
    else setError(response.error);
  }

  function onOpenChange(open: boolean) {
    isOpen.current = open;
    if (open) void load();
  }

  const waiting = slow
    ? 'zKillboard is still processing this data. It will appear here when it’s ready…'
    : 'Loading from zKillboard…';

  return (
    <PreviewCard.Root onOpenChange={onOpenChange}>
      <PreviewCard.Trigger delay={300} render={trigger} />
      <PreviewCard.Portal>
        <PreviewCard.Positioner sideOffset={8} side="left" align="start" className="z-50">
          <PreviewCard.Popup className="flex w-64 flex-col gap-2 rounded-md border bg-popover p-3 text-xs text-popover-foreground shadow-md">
            <span className="font-medium">{name}</span>
            {loaded ? (
              <dl className="flex flex-col gap-2">{children(loaded.data, loaded.at)}</dl>
            ) : (
              <p className="text-muted-foreground">{error ?? waiting}</p>
            )}
          </PreviewCard.Popup>
        </PreviewCard.Positioner>
      </PreviewCard.Portal>
    </PreviewCard.Root>
  );
}

/** The most used wormhole ship, with `detail` saying what it was counted from. */
export function TopShipFact({ ship, detail }: { ship: TopShip | null; detail: string }) {
  return (
    <div>
      <dt className="text-muted-foreground">Most used ship in wormholes</dt>
      {ship ? (
        <dd className="mt-1 flex items-center gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={ccpImageUrl('types', ship.typeId, 'icon', 64)}
            alt=""
            className="size-8 shrink-0 rounded-sm bg-muted"
          />
          <span className="min-w-0">
            <span className="block truncate font-medium">{ship.name}</span>
            <span className="text-muted-foreground">{detail}</span>
          </span>
        </dd>
      ) : (
        <dd>No wormhole kills or losses</dd>
      )}
    </div>
  );
}

export function killsAndLosses(count: number): string {
  return count === 1 ? 'kill or loss' : `${count} kills and losses`;
}
