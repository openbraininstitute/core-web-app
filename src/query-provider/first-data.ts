/**
 * @file Loads data on the server, so a page arrives with its data inside.
 *
 * Without it, a page opens empty, then the browser asks for the data and the user waits. With it,
 * the server asks for the data while it builds the page.
 *
 * We do not wait forever. After 250 ms the page leaves, and the browser asks for what is missing.
 *
 * The README in this folder tells the whole story, step by step.
 *
 * @example
 * // in a page or a layout, on the server
 * await addFirstQueries([savedSelectionQuery()]);
 */

import 'server-only';

import { headers } from 'next/headers';
import { cache } from 'react';

import { NO_FIRST_DATA_HEADER } from '@/query-provider/constants';
import { getQueryClient } from '@/query-provider/server';

import type { FetchQueryOptions, QueryKey } from '@tanstack/react-query';

const TIME_LIMIT_MS = 250;

const firstDataOfRequest = cache(() => new Set<Promise<unknown>>());
const firstQueryKeysOfRequest = cache((): QueryKey[] => []);

/** Registers data that `waitForFirstData` waits for, in any layout or page of the same request. */
export function addFirstData<T>(data: Promise<T>) {
  firstDataOfRequest().add(data);
  return data;
}

/** Waits until the data registered in this request is there, at most `limitMs`. */
export async function waitForFirstData(limitMs = TIME_LIMIT_MS) {
  await Promise.race([
    Promise.allSettled(firstDataOfRequest()),
    new Promise((resolve) => setTimeout(resolve, limitMs)),
  ]);
  await new Promise((resolve) => setImmediate(resolve));
}

/**
 * True when the browser opens the page itself, false when a link inside the app asks for it or when
 * the request has the `NO_FIRST_DATA_HEADER`.
 */
export async function wantsFirstData() {
  const request = await headers();
  return request.get('sec-fetch-dest') === 'document' && !request.has(NO_FIRST_DATA_HEADER);
}

/** The keys of the queries that `addFirstQueries` asked for in this request. */
export function firstQueryKeys(): ReadonlyArray<QueryKey> {
  return firstQueryKeysOfRequest();
}

/**
 * Asks for the queries a page shows first; the project layout sends their data with the page.
 * Does nothing for a link inside the app: the page opens at once and the browser asks.
 */
export async function addFirstQueries(queries: ReadonlyArray<FetchQueryOptions>) {
  if (!(await wantsFirstData())) return;

  const queryClient = await getQueryClient();
  for (const query of queries) {
    firstQueryKeysOfRequest().push(query.queryKey);
    addFirstData(queryClient.prefetchQuery(query));
  }
}

/** `addFirstQueries` for a layout that must not wait itself: put it in a `Suspense` of its own. */
export async function FirstQueries({ queries }: { queries: ReadonlyArray<FetchQueryOptions> }) {
  await addFirstQueries(queries);
  return null;
}
