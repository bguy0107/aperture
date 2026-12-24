import { act, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { FollowCharacterBridge } from '@/components/map/FollowCharacterBridge';
import { FollowCharacterButton } from '@/components/map/FollowCharacterButton';
import { MapActiveCharProvider, useMapActiveChar } from '@/components/map/MapActiveCharContext';
import { MapPresenceProvider } from '@/components/map/MapPresenceContext';
import { followedCharacterKey, writeFollowedCharacter } from '@/lib/followCharacterPrefs';
import type { MapPresenceEntry, MapSystemNode } from '@/lib/map/loadMap';
import { RealtimeProvider } from '@/lib/realtime/useRealtime';

const MAP_ID = 7;
const SYSTEM_A = 31000001;
const SYSTEM_B = 31000002;
const SYSTEM_C = 31000003;
const MAIN = 100;
const ALT = 101;
const STRANGER = 200;

const A = { id: 'node-a', systemId: SYSTEM_A } as MapSystemNode;
const B = { id: 'node-b', systemId: SYSTEM_B } as MapSystemNode;
const C = { id: 'node-c', systemId: SYSTEM_C } as MapSystemNode;

class FakePort {
  onmessage: ((e: MessageEvent) => void) | null = null;
  postMessage = vi.fn();
  start = vi.fn();
  close = vi.fn();
}

let lastPort: FakePort | null = null;

class FakeSharedWorker {
  port: FakePort;
  constructor() {
    this.port = new FakePort();
    lastPort = this.port;
  }
}

function entry(characterId: number, systemId: number): MapPresenceEntry {
  return {
    characterId,
    characterName: `Pilot ${characterId}`,
    userId: 1,
    mainCharacterId: MAIN,
    mainCharacterName: 'Main',
    systemId,
    systemName: null,
    systemSecurity: null,
    systemTrueSec: null,
    shipTypeId: null,
    shipTypeName: null,
    shipClass: null,
    shipName: null,
    locationAt: '2026-12-01T00:00:00.000Z',
  };
}

let pick: (id: number | null) => void = () => {};
function PickProbe() {
  const { setPickedCharId, activeCharId } = useMapActiveChar();
  useEffect(() => {
    pick = setPickedCharId;
  }, [setPickedCharId]);
  return <output>{activeCharId}</output>;
}

describe('following a character', () => {
  let container: HTMLDivElement;
  let root: Root;
  const onFollow = vi.fn();
  let busy = false;
  const INITIAL = [entry(MAIN, SYSTEM_A), entry(ALT, SYSTEM_B), entry(STRANGER, SYSTEM_A)];

  function render(systems: MapSystemNode[] = [A, B, C]) {
    act(() => {
      root.render(
        <RealtimeProvider>
          <MapPresenceProvider
            initial={INITIAL}
            mapId={String(MAP_ID)}
            blackout={{ active: false, since: null, cleared: false }}
            viewerUserId={1}
          >
            <MapActiveCharProvider
              mapId={String(MAP_ID)}
              viewerCharacters={[
                { id: MAIN, name: 'Main' },
                { id: ALT, name: 'Alt' },
              ]}
              mainCharacterId={MAIN}
            >
              <FollowCharacterBridge
                systems={systems}
                isCanvasBusy={() => busy}
                onFollow={onFollow}
              />
              <FollowCharacterButton />
              <PickProbe />
            </MapActiveCharProvider>
          </MapPresenceProvider>
        </RealtimeProvider>,
      );
    });
  }

  function move(characterId: number, systemId: number, online = true) {
    const load = {
      ...entry(characterId, systemId),
      online,
      locationAt: '2026-12-01T00:01:00.000Z',
    };
    act(() => {
      lastPort!.onmessage!({
        data: { type: 'message', envelope: { task: 'characterUpdate', mapId: MAP_ID, load } },
      } as MessageEvent);
    });
  }

  const button = () => container.querySelector('button')!;
  const toggle = () => act(() => button().click());
  const followed = () => onFollow.mock.calls.map(([id]) => id);

  beforeEach(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT =
      true;
    vi.useFakeTimers();
    vi.stubGlobal('SharedWorker', FakeSharedWorker);
    vi.spyOn(document, 'hasFocus').mockReturnValue(true);
    lastPort = null;
    busy = false;
    onFollow.mockClear();
    writeFollowedCharacter(String(MAP_ID), null);
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    document.body.replaceChildren();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('does nothing until turned on', () => {
    render();
    move(MAIN, SYSTEM_B);
    expect(followed()).toEqual([]);
  });

  it('selects the current system when turned on, then each system the pilot enters', () => {
    render();
    toggle();
    move(MAIN, SYSTEM_B);
    move(MAIN, SYSTEM_C);
    expect(followed()).toEqual(['node-a', 'node-b', 'node-c']);
    expect(button().getAttribute('aria-pressed')).toBe('true');
    expect(localStorage.getItem(followedCharacterKey(String(MAP_ID)))).toBe(String(MAIN));
  });

  it('ignores other pilots, and stops when turned off', () => {
    render();
    toggle();
    onFollow.mockClear();
    move(ALT, SYSTEM_C);
    move(STRANGER, SYSTEM_B);
    toggle();
    move(MAIN, SYSTEM_B);
    expect(followed()).toEqual([]);
  });

  it('leaves a manual selection alone until the next jump', () => {
    render();
    toggle();
    onFollow.mockClear();
    move(MAIN, SYSTEM_A);
    render([A, B, C]);
    expect(followed()).toEqual([]);
  });

  it('waits for a system that is not on the map yet', () => {
    render([A]);
    toggle();
    onFollow.mockClear();
    move(MAIN, SYSTEM_C);
    expect(followed()).toEqual([]);
    render([A, C]);
    expect(followed()).toEqual(['node-c']);
  });

  it('keeps following the same pilot across an offline gap', () => {
    render();
    toggle();
    onFollow.mockClear();
    move(MAIN, SYSTEM_A, false);
    // The alt is now the active character, but is not the one being followed.
    expect(container.querySelector('output')!.textContent).toBe(String(ALT));
    move(ALT, SYSTEM_C);
    move(MAIN, SYSTEM_A);
    expect(followed()).toEqual([]);
    move(MAIN, SYSTEM_B);
    expect(followed()).toEqual(['node-b']);
  });

  it('switches to the character picked while following', () => {
    render();
    toggle();
    onFollow.mockClear();
    act(() => pick(ALT));
    expect(followed()).toEqual(['node-b']);
    move(MAIN, SYSTEM_C);
    expect(followed()).toEqual(['node-b']);
  });

  it('holds the switch while the canvas is busy, then applies only the latest move', () => {
    render();
    toggle();
    onFollow.mockClear();
    busy = true;
    move(MAIN, SYSTEM_B);
    move(MAIN, SYSTEM_C);
    act(() => void vi.advanceTimersByTime(1000));
    expect(followed()).toEqual([]);
    busy = false;
    act(() => void vi.advanceTimersByTime(1000));
    expect(followed()).toEqual(['node-c']);
  });

  it('holds the switch while typing, but not when the page has lost focus', () => {
    const field = document.createElement('textarea');
    document.body.appendChild(field);
    render();
    toggle();
    onFollow.mockClear();
    field.focus();
    move(MAIN, SYSTEM_B);
    act(() => void vi.advanceTimersByTime(1000));
    expect(followed()).toEqual([]);
    vi.mocked(document.hasFocus).mockReturnValue(false);
    act(() => void vi.advanceTimersByTime(1000));
    expect(followed()).toEqual(['node-b']);
  });

  it('holds the switch while a dialog is open', () => {
    const dialog = document.createElement('div');
    dialog.dataset.slot = 'dialog-content';
    render();
    toggle();
    onFollow.mockClear();
    document.body.appendChild(dialog);
    move(MAIN, SYSTEM_B);
    expect(followed()).toEqual([]);
    dialog.remove();
    act(() => void vi.advanceTimersByTime(1000));
    expect(followed()).toEqual(['node-b']);
  });
});
