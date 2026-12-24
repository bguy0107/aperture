// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ZkbRateLimitError } from '@/lib/integrations/zkb';

const mocks = vi.hoisted(() => ({ characterDanger: vi.fn() }));

// The cache and pacing are module state, so each test loads its own copy.
async function load() {
  vi.resetModules();
  vi.doMock('@/lib/integrations/zkb', () => ({
    ZkbRateLimitError,
    characterDanger: mocks.characterDanger,
  }));
  return (await import('@/lib/pilots/danger')).dangerForPilots;
}

async function settle<T>(promise: Promise<T>): Promise<T> {
  await vi.runAllTimersAsync();
  return promise;
}

describe('dangerForPilots', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mocks.characterDanger.mockReset();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('spaces requests out and shares cached ratings', async () => {
    const dangerForPilots = await load();
    const startedAt: number[] = [];
    mocks.characterDanger.mockImplementation(async (id: number) => {
      startedAt.push(Date.now());
      return id === 3 ? null : id * 10;
    });
    const [first, second] = await settle(
      Promise.all([dangerForPilots([1, 2, 3]), dangerForPilots([1])]),
    );
    expect(first).toEqual({ danger: { 1: 10, 2: 20, 3: null }, rateLimited: false });
    expect(second.danger).toEqual({ 1: 10 });
    expect(startedAt.map((t) => t - startedAt[0]!)).toEqual([0, 150, 300]);
  });

  it('leaves out a failed pilot and tries them again next time', async () => {
    const dangerForPilots = await load();
    mocks.characterDanger.mockRejectedValueOnce(new Error('timeout')).mockResolvedValue(50);
    expect(await settle(dangerForPilots([1, 2]))).toEqual({
      danger: { 2: 50 },
      rateLimited: false,
    });
    expect((await settle(dangerForPilots([1]))).danger).toEqual({ 1: 50 });
  });

  it('sends nothing until a rate limit has passed', async () => {
    const dangerForPilots = await load();
    mocks.characterDanger.mockRejectedValueOnce(new ZkbRateLimitError(60)).mockResolvedValue(50);
    expect(await settle(dangerForPilots([1, 2]))).toEqual({ danger: {}, rateLimited: true });
    expect(mocks.characterDanger).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(60_000);
    expect((await settle(dangerForPilots([1]))).danger).toEqual({ 1: 50 });
  });
});
