import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PilotLookup } from '@/components/sidebar/PilotLookup';
import { resolvePilotList, TooManyNamesError } from '@/lib/pilots/resolvePilots';

const mocks = vi.hoisted(() => ({ esiCall: vi.fn(), lookUp: vi.fn() }));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/esi/client', () => ({ esiCall: mocks.esiCall }));
vi.mock('@/lib/pilots/client', () => ({ lookUpPilotsOnServer: mocks.lookUp }));

beforeEach(() => {
  vi.resetAllMocks();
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

  it('shows only the newest paste when replies arrive out of order', async () => {
    const replies: ((id: number) => void)[] = [];
    mocks.lookUp.mockImplementation(
      () =>
        new Promise((resolve) =>
          replies.push((id) =>
            resolve({ ok: true, data: { pilots: [{ characterId: id, name: `P${id}` }], notFound: [] } }),
          ),
        ),
    );
    await paste('first');
    await paste('second');
    expect(field().value).toBe('second');
    await act(async () => replies[1]!(2));
    await act(async () => replies[0]!(1));
    expect(container.textContent).toContain('P2');
    expect(container.textContent).not.toContain('P1');
  });
});
