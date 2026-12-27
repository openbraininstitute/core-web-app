import { beforeEach, describe, expect, it, vi } from 'vitest';

const request = vi.hoisted(() => ({ headers: new Headers() }));

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({ headers: async () => request.headers }));

vi.mock('react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react')>()),
  cache: <T>(create: () => T) => {
    let value: T | undefined;
    return () => {
      value ??= create();
      return value;
    };
  },
}));

function later<T>(value: T, ms: number) {
  return new Promise<T>((resolve) => setTimeout(() => resolve(value), ms));
}

async function timeOf(work: Promise<unknown>) {
  const start = performance.now();
  await work;
  return performance.now() - start;
}

describe('first data of a request', () => {
  beforeEach(() => vi.resetModules());

  it('waits for the data registered by every layout and page', async () => {
    const { addFirstData, waitForFirstData } = await import('@/query-provider/first-data');
    const loaded: string[] = [];
    void addFirstData(later('layout', 20)).then((name) => loaded.push(name));
    void addFirstData(later('page', 60)).then((name) => loaded.push(name));

    await waitForFirstData();

    expect(loaded).toEqual(['layout', 'page']);
  });

  it('stops waiting after 250 ms, or after the time a page gives it', async () => {
    const { addFirstData, waitForFirstData } = await import('@/query-provider/first-data');
    addFirstData(later('slow', 2000));

    const [usual, longer] = await Promise.all([
      timeOf(waitForFirstData()),
      timeOf(waitForFirstData(600)),
    ]);

    expect(usual).toBeGreaterThanOrEqual(240);
    expect(usual).toBeLessThan(590);
    expect(longer).toBeGreaterThanOrEqual(590);
    expect(longer).toBeLessThan(1900);
  });

  it('does not wait when nothing is registered, and goes on when a request fails', async () => {
    const { addFirstData, waitForFirstData } = await import('@/query-provider/first-data');
    expect(await timeOf(waitForFirstData())).toBeLessThan(200);

    const failed = addFirstData(Promise.reject(new Error('no answer')));
    await expect(waitForFirstData()).resolves.toBeUndefined();
    await expect(failed).rejects.toThrow('no answer');
  });
});

describe('isFullPageLoad', () => {
  it.each([
    ['document', true],
    ['empty', false],
    [undefined, false],
  ])('for `sec-fetch-dest: %s` is %s', async (destination, expected) => {
    const { isFullPageLoad } = await import('@/query-provider/first-data');
    request.headers = new Headers(destination ? { 'sec-fetch-dest': destination } : {});

    expect(await isFullPageLoad()).toBe(expected);
  });
});
