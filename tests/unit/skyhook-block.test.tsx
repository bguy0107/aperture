import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SkyhookBlock } from '@/components/sidebar/SkyhookBlock';
import { raidableSkyhooksSchema } from '@/lib/esi/decoders';
import type { NearbySkyhook, NearbySkyhooks } from '@/types';

const NOW = Date.parse('2026-12-26T03:00:00Z');
const at = (minutes: number) => new Date(NOW + minutes * 60_000).toISOString();

const hook = (over: Partial<NearbySkyhook>): NearbySkyhook => ({
  planetId: 40000001,
  systemId: 30004759,
  systemName: '1DQ1-A',
  planetName: '1DQ1-A IV',
  planetTypeId: 2015,
  jumps: 3,
  raidableFrom: at(-18),
  raidableUntil: at(42),
  ...over,
});

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

const fetchMock = vi.fn();
let root: Root;
let host: HTMLElement;

function reply(data: Partial<NearbySkyhooks>) {
  fetchMock.mockImplementation(async () =>
    Response.json({ ok: true, data: { skyhooks: [], refreshedAt: at(-2), refreshAvailableAt: null, ...data } }),
  );
}

async function show(systemId = 1) {
  await act(async () => root.render(<SkyhookBlock systemId={systemId} />));
}

const advance = (minutes: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(minutes * 60_000);
  });

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers({ now: NOW });
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockReset();
  localStorage.clear();
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('SkyhookBlock', () => {
  it('shows jumps, planet type, countdown and EVE-time window', async () => {
    reply({
      skyhooks: [
        hook({}),
        hook({ planetId: 2, planetName: null, planetTypeId: null, jumps: 0, raidableFrom: at(72), raidableUntil: at(132) }),
      ],
    });
    await show();
    const [open, upcoming] = [...host.querySelectorAll('li')].map((li) => li.textContent);
    expect(open).toBe('1DQ1-A IV · Lava3jOpen, 42m left02:42–03:42');
    expect(upcoming).toBe('1DQ1-A0jOpens in 1h 12m04:12–05:12');
  });

  it('drops a skyhook once its window closes', async () => {
    reply({ skyhooks: [hook({ raidableUntil: at(1) })], refreshedAt: at(0) });
    await show();
    expect(host.querySelectorAll('li')).toHaveLength(1);
    await advance(2);
    expect(host.textContent).toContain('None open or opening soon within 5 jumps.');
  });

  it('asks for the remembered range, and ignores a stored value it does not offer', async () => {
    reply({});
    localStorage.setItem('aperture:intel:skyhook-range', '10');
    await show();
    expect(fetchMock.mock.lastCall![0]).toBe('/api/system/1/skyhooks?jumps=10');
    localStorage.setItem('aperture:intel:skyhook-range', '999');
    await show(2);
    expect(fetchMock.mock.lastCall![0]).toBe('/api/system/2/skyhooks?jumps=5');
  });

  it("never shows one system's list under another", async () => {
    reply({ skyhooks: [hook({})] });
    await show(1);
    fetchMock.mockImplementation(() => new Promise(() => {}));
    await show(2);
    expect(host.querySelectorAll('li')).toHaveLength(0);
    expect(host.textContent).toContain('Loading');
  });

  it('keeps the list when a reload fails, and flags the error', async () => {
    reply({ skyhooks: [hook({})] });
    await show();
    fetchMock.mockRejectedValue(new Error('offline'));
    await advance(1);
    expect(host.querySelectorAll('li')).toHaveLength(1);
    expect(host.textContent).toContain('Failed to load skyhooks.');
  });

  it.each([true, false])('copies the system name on right-click (allowed: %s)', async (allowed) => {
    toast.success.mockReset();
    toast.error.mockReset();
    const writeText = vi.fn(() => (allowed ? Promise.resolve() : Promise.reject(new Error('no'))));
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { clipboard: { writeText } }));
    reply({ skyhooks: [hook({})] });
    await show();
    await act(async () => {
      host
        .querySelector('li')!
        .dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
      await vi.advanceTimersByTimeAsync(50);
    });
    const item = document.querySelector<HTMLElement>('[role=menuitem]')!;
    expect(item.textContent).toBe('Copy system name');
    await act(async () => {
      item.click();
      await vi.advanceTimersByTimeAsync(50);
    });
    expect(writeText).toHaveBeenCalledWith('1DQ1-A');
    expect(toast.success).toHaveBeenCalledTimes(allowed ? 1 : 0);
    expect(toast.error).toHaveBeenCalledTimes(allowed ? 0 : 1);
  });

  it('refreshes on click, reloads, and waits out the cooldown', async () => {
    reply({ refreshedAt: at(-40) });
    await show();
    const button = host.querySelector<HTMLButtonElement>('[aria-label="Refresh skyhooks"]')!;
    expect(host.textContent).toContain('Updated 40m ago');
    expect(button.disabled).toBe(false);

    reply({ skyhooks: [hook({})], refreshedAt: at(0), refreshAvailableAt: at(5) });
    await act(async () => button.click());
    expect(fetchMock.mock.calls.slice(-2).map(([url]) => url)).toEqual([
      '/api/skyhooks/refresh',
      '/api/system/1/skyhooks?jumps=5',
    ]);
    expect(host.querySelectorAll('li')).toHaveLength(1);
    expect(button.disabled).toBe(true);
    await advance(6);
    expect(button.disabled).toBe(false);
  });

  it('toasts a failed refresh and keeps the list', async () => {
    toast.error.mockReset();
    reply({ skyhooks: [hook({})] });
    await show();
    fetchMock.mockImplementationOnce(async () => Response.json({ ok: false, error: 'Nope.' }));
    await act(async () =>
      host.querySelector<HTMLButtonElement>('[aria-label="Refresh skyhooks"]')!.click(),
    );
    expect(toast.error).toHaveBeenCalledWith('Nope.');
    expect(host.querySelectorAll('li')).toHaveLength(1);
  });

  it('warns about a stale or missing feed instead of reporting none', async () => {
    reply({ refreshedAt: at(-140) });
    await show(1);
    expect(host.textContent).toContain('Last updated 2h 20m ago');
    reply({ refreshedAt: null });
    await show(2);
    expect(host.textContent).toContain('No skyhook data yet.');
    expect(host.textContent).not.toContain('None open');
  });
});

describe('raidableSkyhooksSchema', () => {
  it('accepts the documented shape and rejects drift', () => {
    const row = {
      planet_id: 40000001,
      solar_system_id: 30004759,
      theft_vulnerability: { start: '2026-02-23T12:00:00Z', end: '2026-02-23T13:00:00Z' },
    };
    expect(raidableSkyhooksSchema.parse({ skyhooks: [row] }).skyhooks).toEqual([row]);
    expect(raidableSkyhooksSchema.safeParse([row]).success).toBe(false);
  });
});
