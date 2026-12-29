import { beforeEach, describe, expect, it, vi } from 'vitest';

import { NO_FIRST_DATA_HEADER } from '@/query-provider/constants';

const request = vi.hoisted(() => ({ headers: new Headers() }));

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({ headers: async () => request.headers }));
vi.mock('next/server', () => ({ connection: async () => {} }));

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

describe('addFirstQueries', () => {
  const query = (name: string) => ({ queryKey: [name], queryFn: vi.fn(() => later(name, 20)) });

  beforeEach(() => vi.resetModules());

  it('asks for the queries of a page the browser opens, and names them for the layout', async () => {
    const { addFirstQueries, firstQueryKeys, waitForFirstData } = await import(
      '@/query-provider/first-data'
    );
    const { getQueryClient } = await import('@/query-provider/server');
    request.headers = new Headers({ 'sec-fetch-dest': 'document' });

    await addFirstQueries([query('species'), query('atlases')]);
    await addFirstQueries([query('welcome')]);
    await waitForFirstData();

    const queryClient = await getQueryClient();
    expect(firstQueryKeys()).toEqual([['species'], ['atlases'], ['welcome']]);
    expect(firstQueryKeys().map((key) => queryClient.getQueryData(key))).toEqual([
      'species',
      'atlases',
      'welcome',
    ]);
  });

  it('asks for nothing when a link inside the app asks for the page', async () => {
    const { FirstQueries, firstQueryKeys } = await import('@/query-provider/first-data');
    request.headers = new Headers({ 'sec-fetch-dest': 'empty' });
    const species = query('species');

    expect(await FirstQueries({ queries: [species] })).toBeNull();
    expect(species.queryFn).not.toHaveBeenCalled();
    expect(firstQueryKeys()).toEqual([]);
  });
});

describe('wantsFirstData', () => {
  it.each([
    ['document', true],
    ['empty', false],
    [undefined, false],
  ])('for `sec-fetch-dest: %s` is %s', async (destination, expected) => {
    const { wantsFirstData } = await import('@/query-provider/first-data');
    request.headers = new Headers(destination ? { 'sec-fetch-dest': destination } : {});

    expect(await wantsFirstData()).toBe(expected);
  });

  it('is false for a page that is asked for without first data', async () => {
    const { wantsFirstData } = await import('@/query-provider/first-data');
    request.headers = new Headers({ 'sec-fetch-dest': 'document', [NO_FIRST_DATA_HEADER]: '1' });

    expect(await wantsFirstData()).toBe(false);
  });
});
