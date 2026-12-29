import 'server-only';

import { dehydrate, hashKey, matchQuery } from '@tanstack/react-query';
import { connection } from 'next/server';
import { cache } from 'react';

import { HydrateNow } from '@/query-provider/hydrate-now';
import { makeQueryClient } from '@/query-provider/query-client';

import type { Query, QueryClient, QueryKey } from '@tanstack/react-query';
import type { ReactNode } from 'react';

type TSentQueries = {
  /** Send only these queries, and only the ones that have their data. */
  only?: ReadonlyArray<QueryKey>;
  /**
   * Send the queries whose key starts with one of these, also while they load: their data follows
   * in the same response, after the first render. Read them with `useQuery`, not `useSuspenseQuery`.
   */
  streamed?: ReadonlyArray<QueryKey>;
};

const requestQueryClient = cache(makeQueryClient);

/**
 * The query client of the current request (the same one for every caller in it). Async because
 * TanStack Query reads the clock, which Cache Components allows only at request time: every caller
 * waits for `connection()` first.
 */
export async function getQueryClient() {
  await connection();
  return requestQueryClient();
}

function dehydrateSome(queryClient: QueryClient, { only = [], streamed = [] }: TSentQueries) {
  const hashes = new Set(only.map((key) => hashKey(key)));
  const isStreamed = (query: Query) => streamed.some((queryKey) => matchQuery({ queryKey }, query));
  return {
    state: dehydrate(queryClient, {
      shouldDehydrateQuery: (query) =>
        query.state.status === 'success' && (hashes.has(query.queryHash) || isStreamed(query)),
    }),
    late: dehydrate(queryClient, {
      shouldDehydrateQuery: (query) => query.state.status === 'pending' && isStreamed(query),
    }),
  };
}

/**
 * Sends the data the server has in its query client to the browser, inside the page, so that
 * `useQuery` finds it there instead of asking for it. Without `only` or `streamed` it sends every
 * query.
 */
export async function HydrateClient({
  children,
  only,
  streamed,
}: TSentQueries & { children: ReactNode }) {
  const queryClient = await getQueryClient();
  const sent =
    only || streamed
      ? dehydrateSome(queryClient, { only, streamed })
      : { state: dehydrate(queryClient) };

  return <HydrateNow {...sent}>{children}</HydrateNow>;
}
