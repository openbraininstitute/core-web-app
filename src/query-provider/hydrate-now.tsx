'use client';

import { HydrationBoundary, hydrate, useQueryClient } from '@tanstack/react-query';
import { partition } from 'es-toolkit/array';
import { type ReactNode, useMemo } from 'react';

import type { DehydratedState, QueryClient } from '@tanstack/react-query';

type THydrateNowProps = {
  state: DehydratedState;
  children?: ReactNode;
};

function fillEmptyQueries(client: QueryClient, state: DehydratedState): DehydratedState {
  const cache = client.getQueryCache();
  const [queries, others] = partition(state.queries, (query) => {
    const known = cache.get(query.queryHash);
    return query.state.data !== undefined && known !== undefined && known.state.data === undefined;
  });
  if (queries.length === 0) return state;

  hydrate(client, { mutations: [], queries });
  return { ...state, queries: others };
}

/** `HydrationBoundary` that also gives data, in the same render, to queries a parent already uses. */
export function HydrateNow({ state, children }: THydrateNowProps) {
  const client = useQueryClient();
  const others = useMemo(() => fillEmptyQueries(client, state), [client, state]);

  return <HydrationBoundary state={others}>{children}</HydrationBoundary>;
}
