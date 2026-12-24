'use client';

import { useEffect, useRef } from 'react';
import type { MapSystemNode } from '@/types';
import { useMapActiveChar } from './MapActiveCharContext';

const HOLD_RECHECK_MS = 250;

/**
 * Selects the followed character's system each time they enter one that is on
 * the map. Renders nothing. Must sit inside `MapActiveCharProvider`.
 *
 * A move is applied once, so the viewer can click around freely until the next
 * jump. It waits for a system that isn't on the map yet, and for any
 * interaction that switching the selection would break.
 */
export function FollowCharacterBridge({
  systems,
  isCanvasBusy,
  onFollow,
}: {
  systems: MapSystemNode[];
  /** Read at the moment a move would be applied; true defers it. */
  isCanvasBusy: () => boolean;
  onFollow: (mapSystemId: string) => void;
}) {
  const { followedChar } = useMapActiveChar();
  const followedId = followedChar?.id ?? null;
  const systemId = followedChar?.systemId ?? null;
  const mapSystemId =
    systemId === null ? null : (systems.find((s) => s.systemId === systemId)?.id ?? null);

  const latest = useRef({ isCanvasBusy, onFollow });
  useEffect(() => {
    latest.current = { isCanvasBusy, onFollow };
  });

  const applied = useRef<string | null>(null);
  useEffect(() => {
    if (followedId === null) {
      applied.current = null;
      return;
    }
    // Offline or unlocated. The last move stays applied, so a reconnect in the
    // same system doesn't take the selection back from the viewer.
    if (systemId === null) return;
    if (mapSystemId === null) {
      applied.current = null;
      return;
    }
    const move = `${followedId}:${mapSystemId}`;
    if (applied.current === move) return;

    const tryApply = () => {
      if (latest.current.isCanvasBusy() || isEditing()) return false;
      applied.current = move;
      latest.current.onFollow(mapSystemId);
      return true;
    };
    if (tryApply()) return;
    const timer = setInterval(() => {
      if (tryApply()) clearInterval(timer);
    }, HOLD_RECHECK_MS);
    return () => clearInterval(timer);
  }, [followedId, systemId, mapSystemId]);

  return null;
}

/**
 * Whether the viewer has input in progress that belongs to the selected system.
 * Panels remount per system, dropping uncommitted text, and an open dialog may
 * submit against whichever system is selected at that moment. A field only
 * counts while the page has focus: switching to the game client blurs it, which
 * commits its draft but leaves it as `document.activeElement`.
 */
function isEditing(): boolean {
  if (document.querySelector('[data-slot="dialog-content"]')) return true;
  if (!document.hasFocus()) return false;
  const el = document.activeElement;
  if (!(el instanceof HTMLElement)) return false;
  return (
    el.matches('input:not([type="checkbox"], [type="range"]), textarea') || el.isContentEditable
  );
}
