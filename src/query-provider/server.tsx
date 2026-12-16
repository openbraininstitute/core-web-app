import 'server-only';

import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { connection } from 'next/server';
import { cache } from 'react';

import { makeQueryClient } from '@/query-provider/query-client';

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

export async function HydrateClient({ children }: { children: React.ReactNode }) {
  const queryClient = await getQueryClient();

  return <HydrationBoundary state={dehydrate(queryClient)}>{children}</HydrationBoundary>;
}
