/**
 * A part of the pack by byte range, from the cache where an earlier visit left it, or from Bluenaas, which serves the
 * pack under its digest and refuses a range of another. A part read from Bluenaas goes into the cache.
 */
import { bucket, type CacheBounds, deleteEntry, readEntry, writeEntry } from '@/utils/asset-cache';
import { ProjectDataCache } from '@/utils/project-data-caches';

import { PackGoneError } from './format';

import type { TPackPart, TPackRequest } from '../types';

/** Not built, or built again with another digest. */
const GONE_STATUSES = [404, 409];

export const SPINY_PACK_CACHE = bucket(ProjectDataCache.SpinyMorphologyPack);

/** A part's key in the cache, which must be a URL. */
export const partCacheKey = (sha256: string, part: TPackPart) =>
  `https://spiny-morphology-pack.invalid/${sha256.toLowerCase()}/${part}`;

/** Bytes `start` to `end` of the pack, end excluded, as one range request. */
export async function fetchRange(
  request: TPackRequest,
  start: number,
  end: number,
  signal?: AbortSignal
): Promise<Uint8Array> {
  const response = await fetch(request.url, {
    headers: { ...request.headers, Range: `bytes=${start}-${end - 1}` },
    signal,
  });
  if (response.status !== 206) {
    await response.body?.cancel().catch(() => {});
    const message = `Range of the spiny morphology pack not served (HTTP ${response.status})`;
    throw GONE_STATUSES.includes(response.status) ? new PackGoneError(message) : new Error(message);
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.byteLength !== end - start) {
    throw new Error(`Range of ${bytes.byteLength} bytes, not ${end - start}`);
  }
  return bytes;
}

/** The part, read by `read`; a cached part it cannot read is dropped and fetched again, and never cached. */
export async function readPart<T>(
  request: TPackRequest,
  part: TPackPart,
  cache: CacheBounds | null,
  read: (bytes: Uint8Array) => T,
  signal?: AbortSignal
): Promise<T> {
  const [start, end] = request.parts[part];
  const key = partCacheKey(request.sha256, part);
  const cached = cache && (await readEntry(cache, key, end - start));
  if (cache && cached) {
    try {
      return read(new Uint8Array(cached));
    } catch {
      await deleteEntry(cache, key);
    }
  }
  const bytes = await fetchRange(request, start, end, signal);
  const written = cache && writeEntry(cache, key, bytes.buffer as ArrayBuffer, bytes.byteLength);
  let value: T;
  try {
    value = read(bytes);
  } catch (error) {
    await written;
    if (cache) await deleteEntry(cache, key);
    throw error;
  }
  // The worker ends once the part is read: the write must be done by then.
  await written;
  return value;
}
