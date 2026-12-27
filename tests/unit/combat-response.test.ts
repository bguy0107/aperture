// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { combatResponse } from '@/app/api/pilots/combatResponse';
import { recentKillmails } from '@/lib/integrations/zkb';

const warn = vi.hoisted(() => vi.fn());
vi.mock('server-only', () => ({}));
vi.mock('@/lib/session', () => ({ getSession: async () => ({ characterId: 1n }) }));
vi.mock('@/lib/log/logger', () => ({ logger: { warn } }));

const load = (id: number) => recentKillmails({ type: 'character', id }, 'kills');

describe('combatResponse', () => {
  beforeEach(() => warn.mockReset());

  it.each([
    ['a rate limit', async () => new Response('', { status: 429 }), 429, 'limiting', false],
    ['a refusal', async () => new Response('denied', { status: 403 }), 502, 'refused the request (error 403)', false],
    ['an overload', async () => new Response('queue', { status: 503 }), 502, 'having problems (error 503)', true],
    ['a timeout', async () => { throw new DOMException('timed out', 'TimeoutError'); }, 504, 'too long', true],
    ['a wrong shape', async () => Response.json([{ killmail_id: 1 }]), 502, 'can’t read', false],
    ['a page instead of JSON', async () => new Response('<html>'), 502, 'can’t read', false],
    ['no connection', async () => { throw new TypeError('fetch failed', { cause: new Error('ENOTFOUND') }); }, 502, 'can’t connect', false],
  ])('names and logs %s', async (_name, fetchMock, status, error, slow) => {
    vi.stubGlobal('fetch', vi.fn(fetchMock));
    const res = await combatResponse('5', load);
    vi.unstubAllGlobals();
    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ ok: false, error: expect.stringContaining(error), slow });
    expect(warn).toHaveBeenCalledOnce();
    expect(warn.mock.calls[0]![1]).toMatchObject({ id: '5', error: expect.any(String) });
  });
});
