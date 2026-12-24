import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PilotLookup } from '@/components/sidebar/PilotLookup';
import { resolvePilotList, TooManyNamesError } from '@/lib/pilots/resolvePilots';

const mocks = vi.hoisted(() => ({ esiCall: vi.fn(), lookUp: vi.fn(), danger: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/esi/client', () => ({ esiCall: mocks.esiCall }));
vi.mock('@/lib/pilots/client', () => ({
  lookUpPilotsOnServer: mocks.lookUp,
  fetchPilotDangerOnServer: mocks.danger,
}));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.danger.mockResolvedValue({ ok: true, data: { danger: {}, rateLimited: false } });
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
    await expect(resolvePilotList(names(5001))).rejects.toBeInstanceOf(TooManyNamesError);
  });
});

describe('PilotLookup', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    await act(async () => root.render(<PilotLookup />));
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
  });

  const field = () => container.querySelector('textarea')!;

  async function paste(text: string) {
    const event = new Event('paste', { bubbles: true, cancelable: true });
    Object.assign(event, { clipboardData: { getData: () => text } });
    await act(async () => void field().dispatchEvent(event));
  }

  it('looks up a paste at once, links each pilot, and releases focus', async () => {
    mocks.lookUp.mockResolvedValue({
      ok: true,
      data: { pilots: [{ characterId: 42, name: 'Bob Smith' }], notFound: ['Nobody'] },
    });
    field().focus();
    await paste('Bob Smith\nNobody');
    expect(mocks.lookUp).toHaveBeenCalledWith('Bob Smith\nNobody');
    expect(container.querySelector('a')!.href).toBe('https://zkillboard.com/character/42/');
    expect(container.textContent).toContain('Not found: Nobody');
    expect(document.activeElement).not.toBe(field());
  });

  const button = (label: string) =>
    [...container.querySelectorAll('button')].find((b) => b.textContent === label)!;
  const found = (...ids: number[]) => ({
    ok: true,
    data: { pilots: ids.map((id) => ({ characterId: id, name: `P${id}` })), notFound: [] },
  });

  it('empties the field and adds each paste to the list, re-ranked, until cleared', async () => {
    mocks.lookUp.mockResolvedValueOnce(found(1, 2)).mockResolvedValueOnce(found(2, 3));
    mocks.danger.mockImplementation(async (ids: number[]) => ({
      ok: true,
      data: { danger: Object.fromEntries(ids.map((id) => [id, id * 10])), rateLimited: false },
    }));
    await paste('first');
    expect(field().value).toBe('');
    expect(order()).toEqual(['P2', 'P1']);
    await paste('second');
    expect(order()).toEqual(['P3', 'P2', 'P1']);
    await act(async () => button('Clear').click());
    expect(order()).toEqual([]);
  });

  it('drops a reply that arrives after a clear', async () => {
    let reply!: (value: unknown) => void;
    mocks.lookUp.mockReturnValue(new Promise((resolve) => (reply = resolve)));
    await paste('x');
    await act(async () => button('Clear').click());
    await act(async () => reply(found(1)));
    expect(order()).toEqual([]);
    expect(button('Look up')).toBeDefined();
  });

  it('gives the names back when a lookup fails', async () => {
    mocks.lookUp.mockResolvedValue({ ok: false, error: 'down' });
    await paste('Bob Smith');
    expect(field().value).toBe('Bob Smith');
  });

  const pilots = (n: number) =>
    Array.from({ length: n }, (_, i) => ({ characterId: i + 1, name: `P${i + 1}` }));
  const order = () => [...container.querySelectorAll('li > span')].map((e) => e.textContent);
  const link = (name: string) =>
    [...container.querySelectorAll('a')].find((a) => a.getAttribute('aria-label')!.startsWith(name))!;

  it('ranks most dangerous first and colors the links red to green', async () => {
    mocks.lookUp.mockResolvedValue({ ok: true, data: { pilots: pilots(5), notFound: [] } });
    mocks.danger.mockResolvedValue({
      ok: true,
      data: { danger: { 1: null, 2: 0, 3: 100, 5: 40 }, rateLimited: false },
    });
    await paste('x');
    expect(order()).toEqual(['P3', 'P5', 'P2', 'P4', 'P1']);
    expect(container.textContent).toContain('5 pilots, 1 not rated');
    expect(link('P3 ').style.color).toBe('rgb(240, 66, 66)');
    expect(link('P2 ').style.color).toBe('rgb(66, 240, 66)');
    expect(link('P1 ').style.color).toBe('');
    expect(link('P5 ').title).toBe('40% dangerous, 60% snuggly');
  });

  it('rates in batches and stops once zKillboard rate-limits', async () => {
    mocks.lookUp.mockResolvedValue({ ok: true, data: { pilots: pilots(25), notFound: [] } });
    mocks.danger
      .mockResolvedValueOnce({ ok: true, data: { danger: { 1: 5 }, rateLimited: false } })
      .mockResolvedValueOnce({ ok: true, data: { danger: {}, rateLimited: true } });
    await paste('x');
    expect(mocks.danger.mock.calls.map((c) => c[0].length)).toEqual([10, 10]);
    expect(container.textContent).toContain('25 pilots, 24 not rated');
  });
});
