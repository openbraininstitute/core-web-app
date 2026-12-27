import 'server-only';

import { headers } from 'next/headers';
import { cache } from 'react';

const TIME_LIMIT_MS = 250;

const firstDataOfRequest = cache(() => new Set<Promise<unknown>>());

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

/** True when the browser opens the page itself, false when a link inside the app asks for it. */
export async function isFullPageLoad() {
  return (await headers()).get('sec-fetch-dest') === 'document';
}
