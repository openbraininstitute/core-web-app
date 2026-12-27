import 'server-only';

import { dehydrate, hashKey } from '@tanstack/react-query';
import { connection } from 'next/server';
import { cache } from 'react';

import { HydrateNow } from '@/query-provider/hydrate-now';
import { makeQueryClient } from '@/query-provider/query-client';

import type { Query, QueryClient, QueryKey } from '@tanstack/react-query';
import type { ReactNode } from 'react';

type THydrateClientProps = {
  children: ReactNode;
  /** Send only these queries, and only the ones that have their data. */
  only?: ReadonlyArray<QueryKey>;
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

function dehydrateOnly(queryClient: QueryClient, keys: ReadonlyArray<QueryKey>) {
  const hashes = new Set(keys.map((key) => hashKey(key)));
  return dehydrate(queryClient, {
    shouldDehydrateQuery: ({ queryHash, state }: Query) =>
      state.status === 'success' && hashes.has(queryHash),
  });
}

export async function HydrateClient({ children, only }: THydrateClientProps) {
  const queryClient = await getQueryClient();

  return (
    <HydrateNow state={only ? dehydrateOnly(queryClient, only) : dehydrate(queryClient)}>
      {children}
    </HydrateNow>
  );
}
