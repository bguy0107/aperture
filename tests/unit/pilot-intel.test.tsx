import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PilotIntelModule } from '@/components/sidebar/PilotIntelModule';
import type { MapConnectionEdge, MapPilot, MapSystemNode } from '@/types';
import { pilotIntelTitle } from '@/lib/pilots/panelTitle';
import { groupPilots } from '@/lib/pilots/groups';
import { resolvePilotList, TooManyNamesError } from '@/lib/pilots/resolvePilots';

const mocks = vi.hoisted(() => ({ esiCall: vi.fn(), add: vi.fn(), remove: vi.fn(), setShip: vi.fn(), ships: vi.fn(), danger: vi.fn(), affiliations: vi.fn(), combat: vi.fn(), groupCombat: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/esi/client', () => ({ esiCall: mocks.esiCall }));
vi.mock('@/lib/map/client', () => ({
  addPilotsOnServer: mocks.add,
  removePilotsOnServer: mocks.remove,
  setPilotShipOnServer: mocks.setShip,
}));
vi.mock('@/lib/reference/client', () => ({ fetchShips: mocks.ships }));
vi.mock('@/lib/pilots/client', () => ({
  fetchPilotDangerOnServer: mocks.danger,
  fetchPilotAffiliationsOnServer: mocks.affiliations,
  fetchPilotCombatOnServer: mocks.combat,
  fetchGroupCombatOnServer: mocks.groupCombat,
}));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.danger.mockResolvedValue({ ok: true, data: { danger: {}, rateLimited: false } });
  mocks.affiliations.mockResolvedValue({ ok: true, data: { affiliations: {}, names: {} } });
});

describe('resolvePilotList', () => {
  it('resolves one name per line, in order, and reports the rest', async () => {
    mocks.esiCall.mockResolvedValue({
      characters: [
        { id: 2, name: "Zoe O'Neil" },
        { id: 1, name: 'Bob Smith' },
      ],
    });
    const result = await resolvePilotList("bob smith\r\nZoe O'Neil \r\n\r\nNobody\r\nBob Smith");
    expect(mocks.esiCall.mock.calls[0]![1].body).toEqual(['bob smith', "Zoe O'Neil", 'Nobody']);
    expect(result).toEqual({
      pilots: [
        { characterId: 1, name: 'Bob Smith' },
        { characterId: 2, name: "Zoe O'Neil" },
      ],
      notFound: ['Nobody'],
    });
  });

  it('handles a reply with no characters, and keeps oversized lines away from ESI', async () => {
    mocks.esiCall.mockResolvedValue({});
    const long = 'x'.repeat(101);
    expect(await resolvePilotList(`Nobody\n${long}`)).toEqual({
      pilots: [],
      notFound: ['Nobody', long],
    });
    expect(mocks.esiCall.mock.calls[0]![1].body).toEqual(['Nobody']);
  });

  it('splits long lists into batches, and refuses oversized ones', async () => {
    mocks.esiCall.mockResolvedValue({});
    const names = (n: number) => Array.from({ length: n }, (_, i) => `Pilot ${i}`).join('\n');
    await resolvePilotList(names(501));
    expect(mocks.esiCall.mock.calls.map((c) => c[1].body.length)).toEqual([500, 1]);
    await expect(resolvePilotList(names(1001))).rejects.toBeInstanceOf(TooManyNamesError);
  });
});

describe('groupPilots', () => {
  const pilots = [1, 2, 3, 4, 5, 6].map((id) => ({ characterId: id, name: `P${id}` }));
  const shape = (rows: ReturnType<typeof groupPilots>) =>
    rows.map((r) => ('pilots' in r ? [r.kind, r.id, ...r.pilots.map((p) => p.characterId)] : r.characterId));

  it('groups by alliance across corporations, else by corporation, groups above single pilots', () => {
    const affiliations = {
      1: { corporationId: 10, allianceId: 99 },
      2: { corporationId: 20, allianceId: null },
      3: { corporationId: 11, allianceId: 99 },
      4: { corporationId: 20, allianceId: null },
      5: { corporationId: 30, allianceId: 98 },
      6: null,
    };
    const rank = { 1: 10, 2: 50, 3: 90, 4: 60, 5: 70, 6: 80 } as Record<number, number>;
    expect(shape(groupPilots(pilots, affiliations, (p) => rank[p.characterId]!))).toEqual([
      ['alliance', 99, 3, 1],
      ['corporation', 20, 4, 2],
      6,
      5,
    ]);
  });

  it('never groups an NPC corporation', () => {
    const npc = { corporationId: 1_000_045, allianceId: null };
    expect(shape(groupPilots(pilots.slice(0, 2), { 1: npc, 2: npc }, () => 0))).toEqual([1, 2]);
  });

  it('leaves pilots of unknown affiliation alone, in list order on a tie', () => {
    expect(shape(groupPilots(pilots, {}, () => 0))).toEqual([1, 2, 3, 4, 5, 6]);
  });
});

describe('pilotIntelTitle', () => {
  const connections = [
    ['1', '2'],
    ['2', '3'],
    ['1', '4'],
  ].map(([source, target]) => ({ source, target }) as MapConnectionEdge);
  const title = (mapSystemId: string | null, homeMapSystemId: string | null = '1') =>
    pilotIntelTitle({
      systems: [
        { id: '1', tag: null },
        { id: '2', tag: 'B' },
        { id: '3', tag: 'A' },
        { id: '4', tag: null },
      ] as MapSystemNode[],
      connections,
      homeMapSystemId,
      mapSystemId,
    });

  it('names the chain by its first system, anywhere in it', () => {
    expect(title('2')).toBe('Pilot Intel of Pilots in B Chain');
    expect(title('3')).toBe('Pilot Intel of Pilots in B Chain');
    expect(title('1')).toBe('Pilot Intel of Pilots in Home');
  });

  it('is null without a chain to name', () => {
    expect(title(null)).toBeNull();
    expect(title('4')).toBeNull();
    expect(title('3', null)).toBeNull();
  });
});

describe('PilotIntelModule', () => {
  let container: HTMLDivElement;
  let root: Root;
  const onPilotEvents = vi.fn();

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  // Home is 1, with the chains 2-4 and 3.
  const systems = ['1', '2', '3', '4'].map((id) => ({ id, tag: null }) as MapSystemNode);
  const connections = [
    ['1', '2'],
    ['1', '3'],
    ['2', '4'],
  ].map(([source, target]) => ({ source, target }) as MapConnectionEdge);

  async function show(selected: string | null, pilots: MapPilot[] = []) {
    await act(async () =>
      root.render(
        <PilotIntelModule
          mapId="7"
          system={systems.find((s) => s.id === selected) ?? null}
          systems={systems}
          connections={connections}
          homeMapSystemId="1"
          pilots={pilots}
          onPilotEvents={onPilotEvents}
        />,
      ),
    );
  }

  const pilot = (characterId: number, mapSystemId = '2'): MapPilot => ({
    id: `${mapSystemId}${characterId}`,
    mapSystemId,
    characterId,
    name: `P${characterId}`,
    shipTypeId: null,
    shipName: null,
  });
  const pilots = (n: number) => Array.from({ length: n }, (_, i) => pilot(i + 1));
  const added = (notFound: string[] = []) => ({ ok: true, data: { payloads: ['event'], notFound } });

  const field = () => container.querySelector('textarea')!;
  const button = (label: string) =>
    [...container.querySelectorAll('button')].find((b) => b.textContent === label)!;
  const order = () => [...container.querySelectorAll('li button:not([aria-expanded]) > img + span')].map((e) => e.textContent);
  const link = (name: string) =>
    [...container.querySelectorAll('a')].find((a) => a.getAttribute('aria-label')!.startsWith(name))!;

  async function paste(text: string) {
    const event = new Event('paste', { bubbles: true, cancelable: true });
    Object.assign(event, { clipboardData: { getData: () => text } });
    await act(async () => void field().dispatchEvent(event));
  }

  it('adds a paste to the selected system at once, empties the field and releases focus', async () => {
    mocks.add.mockResolvedValue(added(['Nobody']));
    await show('2');
    field().focus();
    await paste('Bob Smith\nNobody');
    expect(mocks.add).toHaveBeenCalledWith({
      mapId: '7',
      mapSystemId: '2',
      text: 'Bob Smith\nNobody',
    });
    expect(onPilotEvents).toHaveBeenCalledWith(['event']);
    expect(field().value).toBe('');
    expect(document.activeElement).not.toBe(field());
    expect(container.textContent).toContain('Not found: Nobody');
    await show('3');
    expect(container.textContent).not.toContain('Nobody');
  });

  const type = (text: string) =>
    act(async () => {
      const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
      set.call(field(), text);
      field().dispatchEvent(new Event('input', { bubbles: true }));
    });

  it('adds typed names on Enter, but not on Shift+Enter or when empty', async () => {
    mocks.add.mockResolvedValue(added());
    await show('2');
    const enter = (shiftKey = false) =>
      act(async () => {
        field().dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Enter', shiftKey, bubbles: true, cancelable: true }),
        );
      });
    await enter();
    await type('Bob Smith');
    await enter(true);
    expect(mocks.add).not.toHaveBeenCalled();
    await enter();
    expect(mocks.add).toHaveBeenCalledWith({ mapId: '7', mapSystemId: '2', text: 'Bob Smith' });
    expect(field().value).toBe('');
  });

  it('hands names back when none of them match, and warns above the list', async () => {
    mocks.add.mockResolvedValue({ ok: true, data: { payloads: [], notFound: ['Bob Smiht'] } });
    await show('2', pilots(1));
    await paste(' Bob Smiht\r\nbob smiht\n');
    expect(field().value).toBe('Bob Smiht');
    const text = container.textContent!;
    expect(text.indexOf('Not found: Bob Smiht')).toBeLessThan(text.indexOf('P1'));
    // One that matches is enough to leave the field empty, even if already listed.
    await paste('P1\nBob Smiht');
    expect(field().value).toBe('');
    expect(container.textContent).toContain('Not found: Bob Smiht');
  });

  it('adds a typed name with the Add button', async () => {
    mocks.add.mockResolvedValue(added());
    await show('2');
    expect(field().placeholder).toBe('Enter Character Name or Paste a List');
    await type('Bob Smith');
    await act(async () => button('Add').click());
    expect(mocks.add).toHaveBeenCalledWith({ mapId: '7', mapSystemId: '2', text: 'Bob Smith' });
    expect(field().value).toBe('');
  });

  it('lists each pilot once across their own chain, and nowhere else', async () => {
    const all = [pilot(5, '2'), pilot(5, '4'), pilot(6, '3'), pilot(7, '1')];
    await show('2', all);
    expect(order()).toEqual(['P5']);
    expect(link('P5 ').href).toBe('https://zkillboard.com/character/5/');
    expect(container.querySelector('img')!.src).toContain('/characters/5/portrait');
    await show('4', all);
    expect(order()).toEqual(['P5']);
    await show('3', all);
    expect(order()).toEqual(['P6']);
    await show('1', all);
    expect(order()).toEqual(['P7']);
  });

  it('clears every row of the chain and leaves the others', async () => {
    mocks.remove.mockResolvedValue({ ok: true, data: ['gone'] });
    await show('4', [pilot(5, '2'), pilot(5, '4'), pilot(6, '3')]);
    await act(async () => button('Clear').click());
    expect(mocks.remove).toHaveBeenCalledWith({ mapId: '7', pilotIds: ['25', '45'] });
    expect(onPilotEvents).toHaveBeenCalledWith(['gone']);
  });

  it('holds off a clear while an add is in flight', async () => {
    mocks.add.mockReturnValue(new Promise(() => {}));
    await show('2', [pilot(1)]);
    await paste('x');
    expect(button('Adding…')).toBeDefined();
    expect(button('Clear').disabled).toBe(true);
  });

  it('takes no names without a selected system', async () => {
    await show(null, [pilot(1)]);
    expect(field().disabled).toBe(true);
    expect(order()).toEqual([]);
  });

  it('gives the names back when an add fails', async () => {
    mocks.add.mockResolvedValue({ ok: false, error: 'down' });
    await show('2');
    await paste('Bob Smith');
    expect(field().value).toBe('Bob Smith');
    expect(onPilotEvents).not.toHaveBeenCalled();
  });

  it('ranks most dangerous first and colors the links red to green', async () => {
    mocks.danger.mockResolvedValue({
      ok: true,
      data: { danger: { 1: null, 2: 0, 3: 100, 5: 40 }, rateLimited: false },
    });
    await show('2', pilots(5));
    expect(mocks.danger).toHaveBeenCalledTimes(1);
    expect(order()).toEqual(['P3', 'P5', 'P2', 'P4', 'P1']);
    expect(container.textContent).not.toContain('Single Pilots');
    expect(container.textContent).toContain('5 pilots, 1 not rated');
    expect(link('P3 ').style.color).toBe('rgb(240, 66, 66)');
    expect(link('P2 ').style.color).toBe('rgb(66, 240, 66)');
    expect(link('P1 ').style.color).toBe('');
    expect(link('P5 ').title).toBe('40% dangerous, 60% snuggly');
  });

  it('rates in batches, stops once zKillboard rate-limits, and rates later arrivals', async () => {
    const rate = (limited: boolean) => async (ids: number[]) => ({
      ok: true,
      data: { danger: Object.fromEntries(ids.slice(limited ? 6 : 0).map((id) => [id, 5])), rateLimited: limited },
    });
    mocks.danger.mockImplementationOnce(rate(false)).mockImplementationOnce(rate(true));
    await show('2', pilots(25));
    expect(mocks.danger.mock.calls.map((c) => c[0].length)).toEqual([10, 10]);
    expect(container.textContent).toContain('25 pilots, 11 not rated');
    mocks.danger.mockImplementation(rate(false));
    await show('2', pilots(26));
    expect(container.textContent).toContain('26 pilots');
    expect(container.textContent).not.toContain('not rated');
  });

  it('nests pilots of one alliance in a collapsed group that expands', async () => {
    mocks.affiliations.mockResolvedValue({
      ok: true,
      data: {
        affiliations: {
          1: { corporationId: 10, allianceId: 99 },
          2: { corporationId: 11, allianceId: 99 },
          3: { corporationId: 12, allianceId: null },
        },
        names: { 99: 'Test Alliance' },
      },
    });
    await show('2', pilots(3));
    const group = () => container.querySelector<HTMLButtonElement>('button[aria-expanded]')!;
    expect(group().textContent).toBe('Test Alliance2 pilots');
    expect(order()).toEqual(['P3']);
    expect(container.querySelector('ul')!.children[1]!.textContent).toBe('Single Pilots');
    expect(group().querySelector('img')!.src).toContain('/alliances/99/logo');
    mocks.groupCombat.mockResolvedValue({
      ok: true,
      data: {
        topShip: { typeId: 22456, name: 'Sabre', uses: 40 },
        wormholeKillmails: 90,
        topSystem: { name: 'J123456', security: 'C5', killmails: 12 },
        killmails: 200,
        since: '2026-12-01T10:00:00Z',
      },
    });
    await act(async () => {
      group().focus();
      await new Promise((resolve) => setTimeout(resolve, 400));
    });
    expect(mocks.groupCombat).toHaveBeenCalledWith('alliance', 99);
    const popup = document.querySelector('[data-side]')!.textContent;
    expect(popup).toContain('J123456 (C5)12 of last 200 kills and losses, since 2026-12-01');
    expect(popup).toContain('SabreFlown 40 times in last 90 kills and losses');
    await act(async () => group().click());
    expect(group().getAttribute('aria-expanded')).toBe('true');
    expect(order()).toEqual(['P1', 'P2', 'P3']);
    expect(mocks.affiliations).toHaveBeenCalledTimes(1);
  });

  it('lists pilots ungrouped when affiliations fail, without asking again', async () => {
    mocks.affiliations.mockResolvedValue({ ok: false, error: 'down' });
    await show('2', pilots(2));
    expect(order()).toEqual(['P1', 'P2']);
    expect(mocks.affiliations).toHaveBeenCalledTimes(1);
  });

  it('shows ship and last kill on hover, and asks again only after a failure', async () => {
    const day = 86_400_000;
    const at = (ms: number) => new Date(Date.now() - ms).toISOString();
    mocks.combat.mockResolvedValueOnce({ ok: false, error: 'busy' }).mockResolvedValue({
      ok: true,
      data: {
        topShip: { typeId: 29990, name: 'Loki', uses: 23 },
        wormholeKillmails: 57,
        lastKillAt: at(3 * day),
      },
    });
    await show('2', pilots(1));
    const name = container.querySelector<HTMLButtonElement>('li > button')!;
    const popup = () => document.querySelector('[data-side]')?.textContent ?? '';
    const open = () =>
      act(async () => {
        name.focus();
        await new Promise((resolve) => setTimeout(resolve, 400));
      });
    const close = () =>
      act(async () => {
        name.blur();
        await new Promise((resolve) => setTimeout(resolve, 400));
      });
    expect(mocks.combat).not.toHaveBeenCalled();
    await open();
    expect(popup()).toContain('busy');
    await close();
    await open();
    expect(popup()).toContain('Loki23 of last 57 kills and losses');
    expect(popup()).toContain('3 days ago');
    await close();
    await open();
    expect(mocks.combat).toHaveBeenCalledTimes(2);
  });

  it('says zKillboard is still processing while it retries, then shows the data or the reason', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      const slow = { ok: false, error: 'zKillboard took too long to answer.', slow: true };
      const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
      const popup = () => document.querySelector('[data-side]')?.textContent ?? '';
      let answer!: (value: unknown) => void;
      mocks.combat
        .mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
        .mockResolvedValue(slow);
      await act(async () => void show('2', pilots(1)));
      await wait(50);
      const name = container.querySelector<HTMLButtonElement>('li > button')!;
      await act(async () => name.focus());
      await wait(400);
      expect(popup()).toContain('Loading from zKillboard');
      await wait(4_000);
      expect(popup()).toContain('still processing');
      await act(async () => answer(slow));
      expect(popup()).toContain('still processing');
      await wait(5_000);
      expect(mocks.combat).toHaveBeenCalledTimes(2);
      await wait(10_000);
      expect(popup()).toContain('still processing');
      await wait(20_000);
      expect(mocks.combat).toHaveBeenCalledTimes(4);
      expect(popup()).toContain('zKillboard took too long to answer.');

      await act(async () => name.blur());
      await wait(400);
      await act(async () => name.focus());
      await wait(400);
      expect(mocks.combat).toHaveBeenCalledTimes(5);
      mocks.combat.mockResolvedValue({
        ok: true,
        data: { topShip: null, wormholeKillmails: 0, lastKillAt: null },
      });
      await wait(5_000);
      expect(popup()).toContain('No kills on record');
    } finally {
      vi.useRealTimers();
    }
  });

  it('stops retrying once the popup is closed', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    try {
      const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
      mocks.combat.mockResolvedValue({ ok: false, error: 'slow', slow: true });
      await act(async () => void show('2', pilots(1)));
      await wait(50);
      const name = container.querySelector<HTMLButtonElement>('li > button')!;
      await act(async () => name.focus());
      await wait(400);
      await act(async () => name.blur());
      await wait(60_000);
      expect(mocks.combat).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  const choose = async (text: string, item: string) => {
    const target = [...container.querySelectorAll('button')].find((b) =>
      b.textContent!.startsWith(text),
    )!;
    await act(async () => {
      target.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
    const option = [...document.querySelectorAll<HTMLElement>('[role=menuitem]')].find(
      (e) => e.textContent === item,
    )!;
    await act(async () => {
      option.click();
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
  };

  it('removes a pilot or a whole group from the chain on right-click', async () => {
    mocks.affiliations.mockResolvedValue({
      ok: true,
      data: {
        affiliations: {
          1: { corporationId: 10, allianceId: 99 },
          2: { corporationId: 11, allianceId: 99 },
        },
        names: { 99: 'Test Alliance' },
      },
    });
    mocks.remove.mockResolvedValue({ ok: true, data: ['gone'] });
    // Pilot 3 is reported twice in this chain and once in another.
    await show('2', [...pilots(3), pilot(3, '4'), pilot(3, '3')]);
    await choose('P3', 'Remove P3');
    expect(mocks.remove).toHaveBeenLastCalledWith({ mapId: '7', pilotIds: ['23', '43'] });
    await choose('Test Alliance', 'Remove Test Alliance (2 pilots)');
    expect(mocks.remove).toHaveBeenLastCalledWith({ mapId: '7', pilotIds: ['21', '22'] });
    expect(onPilotEvents).toHaveBeenLastCalledWith(['gone']);
  });

  it('shows each current ship, and sets one from EVE ships only', async () => {
    mocks.ships.mockResolvedValue({
      ok: true,
      data: [
        { typeId: 1, name: 'Imperial Navy Slicer' },
        { typeId: 2, name: 'Sabre' },
        { typeId: 3, name: 'Sabre Special' },
      ],
    });
    mocks.setShip.mockResolvedValue({ ok: true, data: ['ship'] });
    // Pilot 2 has a known ship, then a later report without one.
    await show('2', [
      pilot(1),
      { ...pilot(2), shipTypeId: 9, shipName: 'Loki' },
      pilot(2, '4'),
    ]);
    const row = (name: string) =>
      [...container.querySelectorAll('li')].find((li) => li.textContent!.startsWith(name))!;
    expect(row('P1').textContent).toContain('Unknown');
    expect(row('P2').textContent).toContain('Loki');

    const dialog = () => document.querySelector<HTMLElement>('[role=dialog]');
    const enterShip = async (text: string) => {
      const input = dialog()!.querySelector('input')!;
      await act(async () => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, text);
        input.dispatchEvent(new Event('input', { bubbles: true }));
      });
      await act(async () => {
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      });
    };
    await choose('P2', 'Set Current Ship');
    await enterShip('Not a ship');
    expect(dialog()!.textContent).toContain('No EVE ship has that name.');
    expect(mocks.setShip).not.toHaveBeenCalled();
    await enterShip('sabre');
    expect(mocks.setShip).toHaveBeenLastCalledWith({
      mapId: '7',
      pilotIds: ['22', '42'],
      shipTypeId: 2,
    });
    expect(onPilotEvents).toHaveBeenLastCalledWith(['ship']);
    expect(dialog()).toBeNull();

    await choose('P2', 'Set Current Ship');
    await act(async () =>
      [...dialog()!.querySelectorAll('button')]
        .find((b) => b.textContent === 'Set to Unknown')!
        .click(),
    );
    expect(mocks.setShip.mock.lastCall![0].shipTypeId).toBeNull();
  });
});
