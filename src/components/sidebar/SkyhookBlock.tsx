'use client';

import { useEffect, useState } from 'react';
import { ContextMenu } from '@base-ui/react/context-menu';
import { Copy } from 'lucide-react';
import { toast } from 'sonner';
import { persisted } from '@/components/map/useMapHeatmap';
import { MenuItem } from '@/components/ui/menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { DEFAULT_SKYHOOK_RANGE, SKYHOOK_RANGES } from '@/lib/map/skyhookRange';
import type { NearbySkyhook, NearbySkyhooks } from '@/types';

const REFETCH_MS = 60_000;
const TICK_MS = 15_000;
const STALE_AFTER_MS = 15 * 60_000;

// The only two planet types that produce reagents, which are what a raid steals.
const REAGENT_PLANETS: Record<number, string> = { 12: 'Ice', 2015: 'Lava' };

const RANGE_LABELS = Object.fromEntries(SKYHOOK_RANGES.map((n) => [n, `${n}j`]));

const useSkyhookRange = persisted<number>(
  'aperture:intel:skyhook-range',
  DEFAULT_SKYHOOK_RANGE,
  (stored) => SKYHOOK_RANGES.find((n) => String(n) === stored) ?? null,
);

type SkyhookResponse = { ok: true; data: NearbySkyhooks } | { ok: false; error: string };

/** What the last request returned, and the request it answers. */
type Loaded = { key: string; data: NearbySkyhooks | null; error: string | null };

export function SkyhookBlock({ systemId }: { systemId: number }) {
  const [range, setRange] = useSkyhookRange();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const key = `${systemId}:${range}`;

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      let error = 'Failed to load skyhooks.';
      try {
        const res = await fetch(`/api/system/${systemId}/skyhooks?jumps=${range}`, {
          signal: controller.signal,
          credentials: 'same-origin',
        });
        const json = (await res.json()) as SkyhookResponse;
        if (controller.signal.aborted) return;
        if (json.ok) {
          setLoaded({ key, data: json.data, error: null });
          setNow(Date.now());
          return;
        }
        error = json.error;
      } catch {
        if (controller.signal.aborted) return;
      }
      // Keep the list already shown for this system and range; its times still hold.
      setLoaded((prev) => ({ key, data: prev?.key === key ? prev.data : null, error }));
    }

    void load();
    const timer = setInterval(() => void load(), REFETCH_MS);
    return () => {
      clearInterval(timer);
      controller.abort();
    };
  }, [systemId, range, key]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, []);

  const current = loaded?.key === key ? loaded : null;

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] uppercase text-muted-foreground">Raidable skyhooks</span>
        <Select
          value={range}
          onValueChange={(value) => {
            if (value !== null) setRange(value);
          }}
          items={RANGE_LABELS}
        >
          <SelectTrigger className="h-6 w-16 text-xs" aria-label="Skyhook range in jumps">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SKYHOOK_RANGES.map((n) => (
              <SelectItem key={n} value={n}>
                {RANGE_LABELS[n]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {current?.error ? <span className="text-destructive">{current.error}</span> : null}
      {current?.data ? (
        <SkyhookList data={current.data} range={range} now={now} />
      ) : current ? null : (
        <span className="text-muted-foreground">Loading…</span>
      )}
    </div>
  );
}

function SkyhookList({ data, range, now }: { data: NearbySkyhooks; range: number; now: number }) {
  const { refreshedAt } = data;
  if (refreshedAt === null) {
    return <span className="text-muted-foreground">No skyhook data yet.</span>;
  }
  const age = now - Date.parse(refreshedAt);
  const rows = data.skyhooks.filter((s) => Date.parse(s.raidableUntil) > now);
  return (
    <>
      {age > STALE_AFTER_MS ? (
        <span className="text-destructive">
          Last updated {duration(age)} ago; skyhooks may be missing.
        </span>
      ) : null}
      {rows.length === 0 ? (
        <span className="text-muted-foreground">
          None open or opening soon within {range} {range === 1 ? 'jump' : 'jumps'}.
        </span>
      ) : (
        <ul className="flex max-h-60 flex-col gap-1.5 overflow-y-auto">
          {rows.map((skyhook) => (
            <SkyhookRow key={skyhook.planetId} skyhook={skyhook} now={now} />
          ))}
        </ul>
      )}
    </>
  );
}

function SkyhookRow({ skyhook, now }: { skyhook: NearbySkyhook; now: number }) {
  const from = Date.parse(skyhook.raidableFrom);
  const until = Date.parse(skyhook.raidableUntil);
  const open = from <= now;
  const planetType =
    skyhook.planetTypeId === null ? undefined : REAGENT_PLANETS[skyhook.planetTypeId];
  return (
    <ContextMenu.Root>
      <ContextMenu.Trigger render={<li className="flex flex-col" />}>
        <div className="flex justify-between gap-2">
          <span className="truncate">
            {skyhook.planetName ?? skyhook.systemName}
            {planetType ? <span className="text-muted-foreground"> · {planetType}</span> : null}
          </span>
          <span className="shrink-0 font-mono">{skyhook.jumps}j</span>
        </div>
        <div className="flex flex-wrap justify-between gap-x-2 text-muted-foreground">
          <span className={open ? 'text-emerald-500' : undefined}>
            {open ? `Open, ${duration(until - now)} left` : `Opens in ${duration(from - now)}`}
          </span>
          <span className="shrink-0 font-mono" title="Raid window, EVE time">
            {eveTime(skyhook.raidableFrom)}–{eveTime(skyhook.raidableUntil)}
          </span>
        </div>
      </ContextMenu.Trigger>
      <ContextMenu.Portal>
        <ContextMenu.Positioner className="z-50 outline-none">
          <ContextMenu.Popup className="min-w-40 rounded-lg border bg-popover p-1 text-sm text-popover-foreground shadow-md">
            <MenuItem
              icon={<Copy className="size-3.5" />}
              onClick={() => void copySystemName(skyhook.systemName)}
            >
              Copy system name
            </MenuItem>
          </ContextMenu.Popup>
        </ContextMenu.Positioner>
      </ContextMenu.Portal>
    </ContextMenu.Root>
  );
}

async function copySystemName(name: string) {
  try {
    await navigator.clipboard.writeText(name);
    toast.success(`Copied ${name}.`);
  } catch {
    toast.error('Could not copy the system name.');
  }
}

/** `1h 05m`, `42m`, or `<1m`. */
function duration(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  if (minutes < 1) return '<1m';
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours}h ${String(minutes % 60).padStart(2, '0')}m` : `${minutes}m`;
}

/** `HH:MM` of an ISO timestamp in UTC, which is EVE time. */
function eveTime(iso: string): string {
  return iso.slice(11, 16);
}
