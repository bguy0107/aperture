'use client';

import { Fragment, useEffect, useMemo, useState } from 'react';
import { ChevronRight, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { GroupPopup } from '@/components/sidebar/GroupPopup';
import { PilotIntelMenu } from '@/components/sidebar/PilotIntelMenu';
import { PilotPopup } from '@/components/sidebar/PilotPopup';
import { SetShipDialog } from '@/components/sidebar/SetShipDialog';
import { ccpImageUrl, zkillboardCharacterUrl } from '@/lib/integrations/links';
import {
  addPilotsOnServer,
  removePilotsOnServer,
  setPilotShipOnServer,
} from '@/lib/map/client';
import { homeBranch } from '@/lib/map/subchainGraph';
import { fetchPilotAffiliationsOnServer, fetchPilotDangerOnServer } from '@/lib/pilots/client';
import { groupPilots, type PilotGroup } from '@/lib/pilots/groups';
import { cn } from '@/lib/utils';
import type {
  MapConnectionEdge,
  MapEventPayload,
  MapPilot,
  MapSystemNode,
  PilotAffiliation,
  PilotMatch,
} from '@/types';
import { apertureConfig } from '../../../aperture.config';

/** Rating by character id: 0 snuggly to 100 dangerous, null for no zKillboard record. */
type DangerById = Record<number, number | null>;

/**
 * Danger ratings for `pilots`, fetched a batch at a time, newest pilots first so
 * that an addition is always asked for even after an earlier batch was refused.
 */
function useDanger(pilots: PilotMatch[]) {
  const [danger, setDanger] = useState<DangerById>({});
  const [unavailable, setUnavailable] = useState<ReadonlySet<number>>(new Set());
  // The newest unrated pilot when a batch was refused; a newer one lifts the pause.
  const [pausedAt, setPausedAt] = useState<number | null>(null);

  const batch = pilots
    .slice(-apertureConfig.PILOT_DANGER_MAX)
    .map((p) => p.characterId)
    .filter((id) => danger[id] === undefined && !unavailable.has(id))
    .slice(-apertureConfig.PILOT_DANGER_BATCH);
  const batchKey = batch.join(',');
  const rating = batch.length > 0 && batch.at(-1) !== pausedAt;

  useEffect(() => {
    if (!rating) return;
    const ids = batchKey.split(',').map(Number);
    void fetchPilotDangerOnServer(ids).then((response) => {
      if (!response.ok) return setPausedAt(ids.at(-1)!);
      const found = response.data.danger;
      setDanger((prev) => ({ ...prev, ...found }));
      const unrated = ids.filter((id) => found[id] === undefined);
      if (response.data.rateLimited) setPausedAt(unrated.at(-1) ?? null);
      else setUnavailable((prev) => new Set([...prev, ...unrated]));
    });
  }, [batchKey, rating]);

  const retry = () => {
    setUnavailable(new Set());
    setPausedAt(null);
  };
  return { danger, rating, retry };
}

/** Corporation and alliance of `pilots`, each asked for once. Null marks one ESI knows nothing of. */
function useAffiliations(pilots: PilotMatch[]) {
  const [affiliations, setAffiliations] = useState<Record<number, PilotAffiliation | null>>({});
  const [names, setNames] = useState<Record<number, string>>({});
  // The request that last failed; a different one lifts the pause.
  const [failedKey, setFailedKey] = useState<string | null>(null);

  const key = pilots
    .map((p) => p.characterId)
    .filter((id) => affiliations[id] === undefined)
    .slice(0, apertureConfig.PILOT_AFFILIATION_BATCH)
    .join(',');
  const wanted = key !== '' && key !== failedKey;

  useEffect(() => {
    if (!wanted) return;
    const ids = key.split(',').map(Number);
    void fetchPilotAffiliationsOnServer(ids).then((response) => {
      if (!response.ok) return setFailedKey(key);
      const found = response.data.affiliations;
      setNames((prev) => ({ ...prev, ...response.data.names }));
      setAffiliations((prev) => ({
        ...prev,
        ...Object.fromEntries(ids.map((id) => [id, found[id] ?? null])),
      }));
    });
  }, [key, wanted]);

  return { affiliations, names, retry: () => setFailedKey(null) };
}

export function PilotIntelModule({
  mapId,
  system,
  systems,
  connections,
  homeMapSystemId,
  pilots,
  onPilotEvents,
}: {
  mapId: string;
  system: MapSystemNode | null;
  systems: MapSystemNode[];
  connections: MapConnectionEdge[];
  homeMapSystemId: string | null;
  pilots: MapPilot[];
  onPilotEvents: (payloads: MapEventPayload[]) => void;
}) {
  const [text, setText] = useState('');
  const [adding, setAdding] = useState(0);
  const [clearing, setClearing] = useState(false);
  const [shipFor, setShipFor] = useState<PilotMatch | null>(null);
  const [unmatched, setUnmatched] = useState<{ mapSystemId: string; names: string[] } | null>(null);

  const mapSystemId = system?.id ?? null;
  const chain = useMemo(
    () =>
      mapSystemId === null
        ? new Set<string>()
        : homeBranch({ systems, connections, homeId: homeMapSystemId, systemId: mapSystemId }),
    [systems, connections, homeMapSystemId, mapSystemId],
  );
  const inChain = useMemo(() => pilots.filter((p) => chain.has(p.mapSystemId)), [pilots, chain]);
  // One pilot can be reported in several systems of the chain.
  const listed = useMemo(() => {
    const byCharacter = new Map<number, PilotMatch>();
    for (const p of inChain) if (!byCharacter.has(p.characterId)) byCharacter.set(p.characterId, p);
    return [...byCharacter.values()];
  }, [inChain]);
  // Reporting a pilot again leaves the new report without a ship, so the latest known one stands.
  const ships = useMemo(() => {
    const byCharacter: Record<number, string> = {};
    for (const p of inChain) if (p.shipName !== null) byCharacter[p.characterId] = p.shipName;
    return byCharacter;
  }, [inChain]);
  const notFound = unmatched && chain.has(unmatched.mapSystemId) ? unmatched.names : [];
  const { danger, rating, retry: retryDanger } = useDanger(listed);
  const { affiliations, names, retry: retryAffiliations } = useAffiliations(listed);

  async function add(list: string) {
    if (!list.trim() || mapSystemId === null) return;
    setText('');
    setUnmatched(null);
    setAdding((n) => n + 1);
    const response = await addPilotsOnServer({ mapId, mapSystemId, text: list });
    setAdding((n) => n - 1);
    if (!response.ok) {
      // Hand the names back for a retry, unless something newer is in the field.
      setText((current) => current || list);
      return;
    }
    const missing = response.data.notFound;
    onPilotEvents(response.data.payloads);
    setUnmatched({ mapSystemId, names: missing });
    // With no match at all, hand the names back so a typo can be fixed.
    const entered = new Set(list.split('\n').map((line) => line.trim().toLowerCase()));
    entered.delete('');
    if (missing.length === entered.size) setText((current) => current || missing.join('\n'));
    retryDanger();
    retryAffiliations();
  }

  function handlePaste(e: React.ClipboardEvent<HTMLTextAreaElement>) {
    const pasted = e.clipboardData.getData('text');
    if (!pasted.trim()) return;
    e.preventDefault();
    // Following a character holds off while a text field has focus.
    e.currentTarget.blur();
    void add(pasted);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
    e.preventDefault();
    if (!text.trim()) return;
    e.currentTarget.blur();
    void add(text);
  }

  async function clear() {
    setText('');
    setUnmatched(null);
    if (inChain.length === 0) return;
    setClearing(true);
    const response = await removePilotsOnServer({ mapId, pilotIds: inChain.map((p) => p.id) });
    setClearing(false);
    if (response.ok) onPilotEvents(response.data);
  }

  /** Every report of `pilots` in the chain: acting on only one would leave the others showing. */
  function reportIds(pilots: PilotMatch[]) {
    const ids = new Set(pilots.map((p) => p.characterId));
    return inChain.filter((p) => ids.has(p.characterId)).map((p) => p.id);
  }

  async function remove(removed: PilotMatch[]) {
    const response = await removePilotsOnServer({ mapId, pilotIds: reportIds(removed) });
    if (response.ok) onPilotEvents(response.data);
  }

  async function setShip(pilot: PilotMatch, shipTypeId: number | null) {
    const response = await setPilotShipOnServer({
      mapId,
      pilotIds: reportIds([pilot]),
      shipTypeId,
    });
    if (response.ok) onPilotEvents(response.data);
  }

  const hasResults = listed.length > 0 || notFound.length > 0;

  return (
    <Card size="sm">
      <CardContent className="flex flex-col gap-2 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-1">
          <span className="text-muted-foreground">
            {hasResults ? <PilotCount listed={listed} danger={danger} rating={rating} /> : null}
          </span>
          <div className="flex gap-1">
            <Button
              type="button"
              variant="outline"
              size="xs"
              disabled={!text.trim() || !system}
              onClick={() => void add(text)}
            >
              {adding > 0 ? 'Adding…' : 'Add'}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              disabled={adding > 0 || clearing || (!text && !hasResults)}
              onClick={() => void clear()}
            >
              Clear
            </Button>
          </div>
        </div>
        <textarea
          aria-label="Character name or list"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onPaste={handlePaste}
          onKeyDown={handleKeyDown}
          disabled={!system}
          placeholder={system ? 'Enter Character Name or Paste a List' : 'Select a system to add pilots'}
          className={cn(
            'w-full resize-none rounded-md border border-border bg-background px-2 py-1.5 text-xs outline-none focus:h-20 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40',
            hasResults ? 'h-8' : 'h-20',
          )}
          spellCheck={false}
        />
        {notFound.length > 0 ? (
          <p role="status" className="max-h-20 shrink-0 overflow-y-auto break-words text-amber-500">
            Not found: {notFound.join(', ')}
          </p>
        ) : null}
        {listed.length > 0 ? (
          <PilotResults
            listed={listed}
            danger={danger}
            affiliations={affiliations}
            names={names}
            ships={ships}
            onRemove={(removed) => void remove(removed)}
            onSetShip={setShipFor}
          />
        ) : null}
        {shipFor ? (
          <SetShipDialog
            pilotName={shipFor.name}
            shipName={ships[shipFor.characterId] ?? null}
            onSet={(shipTypeId) => void setShip(shipFor, shipTypeId)}
            onClose={() => setShipFor(null)}
          />
        ) : null}
      </CardContent>
    </Card>
  );
}

/** Most dangerous first, then pilots still without a rating, then those with no record. */
function dangerRank(value: number | null | undefined): number {
  return value === undefined ? -1 : (value ?? -2);
}

function dangerLabel(value: number | null | undefined): string {
  if (value === undefined) return 'not rated';
  if (value === null) return 'no zKillboard record';
  return `${value}% dangerous, ${100 - value}% snuggly`;
}

function dangerStyle(value: number | null | undefined): React.CSSProperties | undefined {
  if (value === undefined || value === null) return undefined;
  // Hue runs from red (0) at 100% dangerous, through yellow, to green (120).
  const hue = Math.round((100 - value) * 1.2);
  return {
    color: `hsl(${hue} 85% 60%)`,
    borderColor: `hsl(${hue} 85% 45%)`,
    backgroundColor: `hsl(${hue} 85% 45% / 0.15)`,
  };
}

function PilotCount({
  listed,
  danger,
  rating,
}: {
  listed: PilotMatch[];
  danger: DangerById;
  rating: boolean;
}) {
  const total = listed.length;
  const unrated = listed.filter((p) => danger[p.characterId] === undefined).length;
  const count = total === 1 ? '1 pilot' : `${total} pilots`;
  if (rating) return `${count}, rating ${total - unrated} of ${total}…`;
  return unrated > 0 ? `${count}, ${unrated} not rated` : count;
}

function PilotResults({
  listed,
  danger,
  affiliations,
  names,
  ships,
  onRemove,
  onSetShip,
}: {
  listed: PilotMatch[];
  danger: DangerById;
  affiliations: Record<number, PilotAffiliation | null>;
  names: Record<number, string>;
  ships: Record<number, string>;
  onRemove: (pilots: PilotMatch[]) => void;
  onSetShip: (pilot: PilotMatch) => void;
}) {
  const [expanded, setExpanded] = useState<ReadonlySet<number>>(new Set());
  const rows = groupPilots(listed, affiliations, (p) => dangerRank(danger[p.characterId]));

  const firstSingle = rows.findIndex((row) => !('pilots' in row));

  const toggle = (id: number) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <div className="flex flex-col gap-2">
      {rows.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {rows.map((row, i) =>
            'pilots' in row ? (
              <GroupRow
                key={`${row.kind}-${row.id}`}
                group={row}
                name={
                  names[row.id] ??
                  `${row.kind === 'alliance' ? 'Alliance' : 'Corporation'} ${row.id}`
                }
                danger={danger}
                expanded={expanded.has(row.id)}
                onToggle={() => toggle(row.id)}
                ships={ships}
                onRemove={onRemove}
                onSetShip={onSetShip}
              />
            ) : (
              <Fragment key={row.characterId}>
                {i > 0 && i === firstSingle ? <SinglePilotsDivider /> : null}
                <PilotRow
                  pilot={row}
                  value={danger[row.characterId]}
                  ships={ships}
                  onRemove={onRemove}
                  onSetShip={onSetShip}
                />
              </Fragment>
            ),
          )}
        </ul>
      ) : null}
    </div>
  );
}

function SinglePilotsDivider() {
  return (
    <li className="flex items-center gap-2 py-1 text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
      Single Pilots
    </li>
  );
}

function GroupRow({
  group,
  name,
  danger,
  expanded,
  onToggle,
  ships,
  onRemove,
  onSetShip,
}: {
  group: PilotGroup;
  name: string;
  danger: DangerById;
  expanded: boolean;
  onToggle: () => void;
  ships: Record<number, string>;
  onRemove: (pilots: PilotMatch[]) => void;
  onSetShip: (pilot: PilotMatch) => void;
}) {
  // Pilots come ranked, so the first is the group's most dangerous.
  const highest = danger[group.pilots[0]!.characterId];
  return (
    <li className="flex flex-col gap-1">
      <PilotIntelMenu
        removeLabel={`Remove ${name} (${group.pilots.length} pilots)`}
        onRemove={() => onRemove(group.pilots)}
        render={<div className="flex flex-col" />}
      >
        <GroupPopup
          group={group}
          name={name}
          trigger={
            <button
              type="button"
              aria-expanded={expanded}
              onClick={onToggle}
              className="flex items-center gap-1 rounded text-left font-medium hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring/40"
            >
              <ChevronRight
                className={cn('size-3 shrink-0 transition-transform', expanded && 'rotate-90')}
                aria-hidden
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={ccpImageUrl(
                  group.kind === 'alliance' ? 'alliances' : 'corporations',
                  group.id,
                  'logo',
                  64,
                )}
                alt=""
                loading="lazy"
                className="mr-1 size-6 shrink-0 rounded-sm bg-muted"
              />
              <span className="truncate">{name}</span>
              <span
                style={dangerStyle(highest)}
                title={`Most dangerous pilot: ${dangerLabel(highest)}`}
                className="ml-auto shrink-0 rounded border border-border px-1.5 py-0.5"
              >
                {group.pilots.length} pilots
              </span>
            </button>
          }
        />
      </PilotIntelMenu>
      {expanded ? (
        <ul className="ml-1.5 flex flex-col gap-1 border-l border-border pl-2.5">
          {group.pilots.map((pilot) => (
            <PilotRow
              key={pilot.characterId}
              pilot={pilot}
              value={danger[pilot.characterId]}
              ships={ships}
              onRemove={onRemove}
              onSetShip={onSetShip}
            />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

function PilotRow({
  pilot,
  value,
  ships,
  onRemove,
  onSetShip,
}: {
  pilot: PilotMatch;
  value: number | null | undefined;
  ships: Record<number, string>;
  onRemove: (pilots: PilotMatch[]) => void;
  onSetShip: (pilot: PilotMatch) => void;
}) {
  return (
    <PilotIntelMenu
      removeLabel={`Remove ${pilot.name}`}
      onRemove={() => onRemove([pilot])}
      onSetShip={() => onSetShip(pilot)}
      render={<li className="flex items-center justify-between gap-2" />}
    >
      <PilotPopup pilot={pilot} shipName={ships[pilot.characterId] ?? null} />
      <a
        href={zkillboardCharacterUrl(pilot.characterId)}
        target="_blank"
        rel="noreferrer"
        aria-label={`${pilot.name} on zKillboard, ${dangerLabel(value)}`}
        title={dangerLabel(value)}
        style={dangerStyle(value)}
        className="inline-flex shrink-0 items-center gap-1 rounded border border-border px-1.5 py-0.5 hover:brightness-125"
      >
        zKill
        <ExternalLink className="size-3" />
      </a>
    </PilotIntelMenu>
  );
}
