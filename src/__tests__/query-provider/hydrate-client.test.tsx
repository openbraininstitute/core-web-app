import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { QueryKey } from '@tanstack/react-query';
import type { ReactElement } from 'react';

const connection = vi.fn(async () => {});

vi.mock('server-only', () => ({}));
vi.mock('next/server', () => ({ connection }));

vi.mock('react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react')>()),
  cache: <T,>(create: () => T) => {
    let value: T | undefined;
    return () => {
      value ??= create();
      return value;
    };
  },
}));

type TSent = { queries: Array<{ queryKey: QueryKey }> };
type THydrated = ReactElement<{ state: TSent; late?: TSent }>;

type TKeys = ReadonlyArray<QueryKey>;

async function sentKeys(chosen: { only?: TKeys; streamed?: TKeys } = {}) {
  const { getQueryClient, HydrateClient } = await import('@/query-provider/server');
  const queryClient = await getQueryClient();
  queryClient.setQueryData(['project'], { name: 'Hippocampus' });
  queryClient.setQueryData(['groups'], []);
  void queryClient.prefetchQuery({ queryKey: ['slow'], queryFn: () => new Promise(() => {}) });
  await queryClient.prefetchQuery({
    queryKey: ['rows', { page: 1 }],
    queryFn: () => Promise.reject(new Error('no answer')),
  });
  queryClient.setQueryData(['rows', { page: 2 }], []);

  const { props } = (await HydrateClient({ children: null, ...chosen })) as THydrated;
  const keysOf = (sent?: TSent) => sent?.queries.map(({ queryKey }) => queryKey);
  return { now: keysOf(props.state), late: keysOf(props.late) };
}

describe('HydrateClient', () => {
  beforeEach(() => vi.resetModules());

  it('sends every query of the request, also the ones still loading', async () => {
    expect(await sentKeys()).toEqual({
      now: [['project'], ['groups'], ['slow'], ['rows', { page: 2 }]],
    });
  });

  it('sends only the queries in `only` that have their data', async () => {
    const only = [['project'], ['slow'], ['not asked for']];
    expect(await sentKeys({ only })).toEqual({ now: [['project']], late: [] });
  });

  it('sends the queries that start with a key in `streamed`, apart while they load', async () => {
    expect(await sentKeys({ streamed: [['slow'], ['rows']] })).toEqual({
      now: [['rows', { page: 2 }]],
      late: [['slow']],
    });
    expect(await sentKeys({ only: [['groups']], streamed: [['slow']] })).toEqual({
      now: [['groups']],
      late: [['slow']],
    });
    expect(await sentKeys({ streamed: [] })).toEqual({ now: [], late: [] });
  });
});
