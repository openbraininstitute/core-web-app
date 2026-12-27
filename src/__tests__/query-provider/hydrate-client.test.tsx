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

type THydrated = ReactElement<{ state: { queries: Array<{ queryKey: QueryKey }> } }>;

async function sentKeys(only?: ReadonlyArray<QueryKey>) {
  const { getQueryClient, HydrateClient } = await import('@/query-provider/server');
  const queryClient = await getQueryClient();
  queryClient.setQueryData(['project'], { name: 'Hippocampus' });
  queryClient.setQueryData(['groups'], []);
  void queryClient.prefetchQuery({ queryKey: ['slow'], queryFn: () => new Promise(() => {}) });

  const element = (await HydrateClient({ children: null, only })) as THydrated;
  return element.props.state.queries.map(({ queryKey }) => queryKey[0]);
}

describe('HydrateClient', () => {
  beforeEach(() => vi.resetModules());

  it('sends every query of the request, also the ones still loading', async () => {
    expect(await sentKeys()).toEqual(['project', 'groups', 'slow']);
  });

  it('sends only the queries in `only` that have their data', async () => {
    expect(await sentKeys([['project'], ['slow'], ['not asked for']])).toEqual(['project']);
  });
});
