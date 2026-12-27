import 'server-only';

import { cache } from 'react';

const TIME_LIMIT_MS = 250;

const firstDataOfRequest = cache(() => new Set<Promise<unknown>>());

/** Registers data that `waitForFirstData` waits for, in any layout or page of the same request. */
export function addFirstData<T>(data: Promise<T>) {
  firstDataOfRequest().add(data);
  return data;
}

/** Waits until the data registered in this request is there, at most 250 ms. */
export async function waitForFirstData() {
  await Promise.race([
    Promise.allSettled(firstDataOfRequest()),
    new Promise((resolve) => setTimeout(resolve, TIME_LIMIT_MS)),
  ]);
  await new Promise((resolve) => setImmediate(resolve));
}
