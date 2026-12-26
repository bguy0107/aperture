'use client';

import { useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { fetchShips } from '@/lib/reference/client';
import { cn } from '@/lib/utils';
import type { ShipOption } from '@/types';

const MAX_SUGGESTIONS = 50;

/** Ships whose name holds `query`: an exact match first, then names starting with it. */
function matchingShips(ships: ShipOption[], query: string): ShipOption[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const rank = (name: string) => (name === q ? 0 : name.startsWith(q) ? 1 : 2);
  return ships
    .map((ship) => ({ ship, name: ship.name.toLowerCase() }))
    .filter(({ name }) => name.includes(q))
    .sort((a, b) => rank(a.name) - rank(b.name))
    .slice(0, MAX_SUGGESTIONS)
    .map(({ ship }) => ship);
}

export function SetShipDialog({
  pilotName,
  shipName,
  onSet,
  onClose,
}: {
  pilotName: string;
  shipName: string | null;
  onSet: (shipTypeId: number | null) => void;
  onClose: () => void;
}) {
  const [ships, setShips] = useState<ShipOption[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    let live = true;
    void fetchShips().then((result) => {
      if (!live) return;
      if (result.ok && result.data.length > 0) setShips(result.data);
      else setFailed(true);
    });
    return () => {
      live = false;
    };
  }, []);

  const matches = useMemo(() => matchingShips(ships ?? [], query), [ships, query]);

  function choose(shipTypeId: number | null) {
    onSet(shipTypeId);
    onClose();
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.nativeEvent.isComposing || matches.length === 0) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActiveIndex((i) => (i + step + matches.length) % matches.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      choose(matches[activeIndex]!.typeId);
    }
  }

  const hint = failed
    ? 'The ship list can’t be loaded right now.'
    : !query.trim()
      ? 'Type part of a ship’s name.'
      : ships === null
        ? 'Loading ships…'
        : 'No EVE ship has that name.';

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      {/* Focus returning to the pilot would open their hover popup. */}
      <DialogContent className="max-w-sm" finalFocus={false}>
        <DialogHeader>
          <DialogTitle>Set Current Ship</DialogTitle>
          <DialogDescription>
            {pilotName}: {shipName ?? 'Unknown'}
          </DialogDescription>
        </DialogHeader>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            autoFocus
            aria-label="Ship name"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Ship name, e.g. Sabre"
            className="pl-8"
          />
        </div>
        <div className="max-h-56 overflow-auto rounded-md text-xs ring-1 ring-foreground/10">
          {matches.length > 0 ? (
            <ul>
              {matches.map((ship, i) => (
                <li key={ship.typeId}>
                  <button
                    type="button"
                    ref={i === activeIndex ? (el) => el?.scrollIntoView?.({ block: 'nearest' }) : null}
                    onClick={() => choose(ship.typeId)}
                    onMouseMove={() => setActiveIndex(i)}
                    className={cn('w-full px-3 py-1.5 text-left', i === activeIndex && 'bg-muted/70')}
                  >
                    {ship.name}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-3 py-6 text-center text-muted-foreground">{hint}</p>
          )}
        </div>
        {shipName !== null ? (
          <Button type="button" variant="outline" size="sm" onClick={() => choose(null)}>
            Set to Unknown
          </Button>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
