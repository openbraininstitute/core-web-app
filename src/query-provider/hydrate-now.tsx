/**
 * @file Takes the data that came with the page and gives it to `useQuery`.
 *
 * TanStack Query has a component for this, `HydrationBoundary`. But when a component already uses
 * the query, it gives the data a bit late, after a first draw with no data. This one gives it right
 * away, so you see no empty flash.
 *
 * You will not need it directly. Use `HydrateClient` from `server.tsx`, which calls it for you.
 *
 * @example
 * <HydrateNow state={state}>{children}</HydrateNow>
 */

'use client';

import { HydrationBoundary, hydrate, useQueryClient } from '@tanstack/react-query';
import { partition } from 'es-toolkit/array';
import { type ReactNode, useEffect, useMemo } from 'react';

import type { DehydratedState, QueryClient } from '@tanstack/react-query';

type THydrateNowProps = {
  state: DehydratedState;
  /** Queries that still load: their data follows in the same response. */
  late?: DehydratedState;
  children?: ReactNode;
};

type TFirstRender = { ended: Promise<void>; end: () => void };

const NOTHING_LATE: DehydratedState = { mutations: [], queries: [] };

const firstRenders = new WeakMap<DehydratedState, TFirstRender>();

/** One per `late`, not per component: React can drop a component before it ends its first render. */
function firstRenderOf(late: DehydratedState): TFirstRender {
  const known = firstRenders.get(late);
  if (known) return known;

  let end = () => {};
  const ended = new Promise<void>((resolve) => {
    end = resolve;
  });
  const firstRender = { ended, end };
  firstRenders.set(late, firstRender);
  return firstRender;
}

function holdBack(late: DehydratedState) {
  const { ended } = firstRenderOf(late);
  return late.queries.map((query) => ({ ...query, promise: ended.then(() => query.promise) }));
}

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

/**
 * `HydrationBoundary` that also gives data, in the same render, to queries a parent already uses.
 * Data in `late` waits for the end of the first render, because the server drew the page without it.
 */
export function HydrateNow({ state, late = NOTHING_LATE, children }: THydrateNowProps) {
  const client = useQueryClient();
  const others = useMemo(
    () => fillEmptyQueries(client, { ...state, queries: [...state.queries, ...holdBack(late)] }),
    [client, state, late]
  );

  useEffect(() => firstRenderOf(late).end(), [late]);

  return <HydrationBoundary state={others}>{children}</HydrationBoundary>;
}
