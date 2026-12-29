import { ready } from 'h5wasm';

import { type CacheBounds, deleteEntry, openEntry, writeEntry } from '@/utils/asset-cache';
import {
  AssetFetchError,
  contentLength,
  HDF5_SIGNATURE,
  isHDF5Signature,
  watchForStall,
} from '@/utils/h5/download';
import { MAX_ASSET_BYTES } from '@/utils/h5/limits';
import { fetchRest, fetchStart, RemoteFile, type TDownloadRequest } from '@/utils/h5/remote-file';

export { STALL_MS } from '@/utils/h5/download';

/**
 * Download progress reported from a worker's fetch loop. `total` is null when the response
 * carries no Content-Length.
 */
export type DownloadProgress = {
  received: number;
  total: number | null;
};

/** Throttle progress emits so a 1 GB file doesn't flood the Comlink channel. */
const PROGRESS_BYTE_STEP = 2 * 1024 * 1024;

function formatSize(bytes: number): string {
  return `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GiB`;
}

/**
 * `bytes` is what we know: the declared length where the server gave one, and
 * how far the download had got where it did not. Passing the limit itself would
 * read "over 2.0 GiB; limit 2.0 GiB", which tells the reader nothing.
 */
function tooLargeError(bytes: number, exact: boolean): AssetFetchError {
  const size = exact ? formatSize(bytes) : `over ${formatSize(bytes)}`;
  return new AssetFetchError(
    0,
    `Asset is too large to open in the browser (${size}; limit ${formatSize(MAX_ASSET_BYTES)})`
  );
}

type EmscriptenFS = Awaited<typeof ready>['FS'];
type FSStream = ReturnType<EmscriptenFS['open']>;

/**
 * Whether the file behind an open stream starts with HDF5's signature.
 *
 * A download of the right length need not be the right bytes — an error page served with a
 * matching `Content-Length`, or a cache entry holding something else entirely. Eight bytes here
 * name the problem, in place of a wall of `HDF5-DIAG` frames from inside `H5Fopen`.
 */
function readsAsHDF5(FS: EmscriptenFS, stream: FSStream): boolean {
  const head = new Uint8Array(HDF5_SIGNATURE.length);
  // Positional, so the write position the stream is left at doesn't come into it.
  const read = FS.read(stream, head, 0, head.length, 0);

  return read === head.length && isHDF5Signature(head);
}

/**
 * Write a file under a staging name, publishing it as `filename` once `write` returns.
 *
 * A file under `filename` is then always a complete one — which is what lets callers take finding
 * one as enough. In MEMFS a rename is a relink of the node, so this costs nothing. Should `write`
 * throw, nothing is left behind under either name.
 *
 * (Two writers of one `fileKey` in the same worker would collide on the staging name, as they
 * already would on the final one; there is one download per worker.)
 */
async function publishToFS(
  FS: EmscriptenFS,
  filename: string,
  write: (partial: string) => void | Promise<void>
): Promise<void> {
  const partial = `${filename}.part`;

  try {
    await write(partial);
    FS.rename(partial, filename);
  } catch (err) {
    try {
      FS.unlink(partial);
    } catch {
      /* nothing staged */
    }
    throw err;
  }
}

/**
 * Stream a body into the FS, publishing it as `filename` once it holds up.
 *
 * Throws, leaving nothing behind, if the body ends short of the length it declared or what arrives
 * is not an HDF5 file.
 */
function streamToFS({
  FS,
  filename,
  body,
  total,
  onProgress,
  onChunk,
}: {
  FS: EmscriptenFS;
  filename: string;
  body: ReadableStream<Uint8Array>;
  total: number | null;
  onProgress?: (progress: DownloadProgress) => void;
  /** Told each time bytes arrive. */
  onChunk?: () => void;
}): Promise<void> {
  return publishToFS(FS, filename, async (partial) => {
    const reader = body.getReader();
    const stream = FS.open(partial, 'w+');
    // Size the file up front where the length is known. Emscripten's MEMFS grows a backing buffer
    // by a factor of 1.125 once past a megabyte, reallocating and copying every time — over a
    // multi-hundred-megabyte download that is several times the file size in memcpy, and it needs
    // the old and new buffers side by side at each step. One allocation avoids all of it.
    if (total) FS.truncate(partial, total);
    // When the total is known, emit on each whole-percent change; otherwise roughly every 2 MB.
    let lastPercent = -1;
    let lastEmittedBytes = 0;
    let offset = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        onChunk?.();
        // A response that declared no length gets checked as it arrives; one
        // that did was already rejected before the first read. Checked before
        // the write, so the chunk that would cross the limit is never stored.
        if (offset + value.byteLength > MAX_ASSET_BYTES) throw tooLargeError(offset, false);
        FS.write(stream, value, 0, value.byteLength, offset);
        offset += value.byteLength;
        if (onProgress) {
          if (total) {
            const percent = Math.floor((offset / total) * 100);
            if (percent !== lastPercent) {
              lastPercent = percent;
              onProgress({ received: offset, total });
            }
          } else if (offset - lastEmittedBytes >= PROGRESS_BYTE_STEP) {
            lastEmittedBytes = offset;
            onProgress({ received: offset, total });
          }
        }
      }
      onProgress?.({ received: offset, total });

      // Content-Length is a promise the transfer either keeps or breaks. A body that ends early is
      // an interrupted download rather than a lenient server, and trimming the file to what did
      // arrive would hand HDF5 something it opens and then rejects at the superblock, several
      // layers from the cause. Only a short body is a failure: a `Content-Encoding` response counts
      // encoded bytes in the header and yields decoded ones through the stream, so a longer one is
      // legitimate.
      if (total && offset < total) {
        throw new AssetFetchError(0, `Asset download ended early: ${offset} of ${total} bytes`);
      }
      if (!readsAsHDF5(FS, stream)) {
        throw new AssetFetchError(0, 'Asset is not an HDF5 file');
      }
    } finally {
      FS.close(stream);
    }
  });
}

/**
 * Restore the file from its cache entry, reporting whether that worked.
 *
 * A cache entry is untrusted input. An interrupted `cache.put` can leave a body shorter than the
 * `Content-Length` it was stored under — Firefox does, where Chrome commits nothing — and the key
 * is a URL that does not change from one attempt to the next, so a partial entry would otherwise
 * fail every future read of the asset the same way, a reload included. So it is read back under
 * the same checks as any other download, and dropped if it doesn't hold up.
 */
async function restoreFromCache({
  FS,
  cache,
  url,
  filename,
}: {
  FS: EmscriptenFS;
  cache: CacheBounds;
  url: string;
  filename: string;
}): Promise<boolean> {
  const cached = await openEntry(cache, url);
  if (!cached) return false;

  try {
    // No progress reporting: a cache hit reads from disk fast enough that the bar would only
    // flicker, so the UI shows its quick spinner instead. The size is what the response declared,
    // which for an encoded one is less than what it decodes to, so `streamToFS` takes a longer
    // body; only a shorter one is an interrupted write.
    await streamToFS({ FS, filename, body: cached.body, total: cached.size || null });

    return true;
  } catch {
    // Whatever the entry turned out to be, it can not be trusted. Drop it and let the caller
    // download afresh, rather than reporting an error whose only answer is a reload.
    await deleteEntry(cache, url);

    return false;
  }
}

/**
 * Streams the asset response body straight into the Emscripten FS, using `CacheStorage` to avoid
 * re-downloading the file across sessions. Returns the filename usable by `new h5wasm.File(...)`.
 *
 * The Emscripten FS belongs to the WASM instance of the thread that instantiated it, so this only
 * makes sense inside the worker that will go on to read the file.
 *
 * Memory profile: peak ~chunk size + final file size in the worker; the main thread never sees
 * the bytes.
 */
export async function fetchToFS(asset: TAsset): Promise<{ filename: string }> {
  const { filename } = await openInFS(asset);
  return { filename };
}

type TAsset = {
  url: string;
  headers: Record<string, string>;
  fileKey: string;
  /** `CacheStorage` bucket to read from and write to. Keep one per asset kind. */
  cache: CacheBounds;
  extension?: string;
  onProgress?: (progress: DownloadProgress) => void;
};

type TInParts = {
  aboveBytes: number;
  reader: string;
  request: () => Promise<TDownloadRequest>;
};

/**
 * Opens an HDF5 file in h5wasm's file system, from the cache when it is there.
 *
 * @param inParts - read a file above `aboveBytes` in parts. Left out: always download it whole
 * @returns the `filename` for `new h5wasm.File(...)`, and `remote` for a file that is read in
 * parts, else null
 * @throws AssetFetchError when the download fails or the file is too large for the browser
 */
export async function openInFS({
  url,
  headers,
  fileKey,
  cache,
  extension = '.h5',
  onProgress,
  inParts,
}: TAsset & { inParts?: TInParts }): Promise<{ filename: string; remote: RemoteFile | null }> {
  const { FS } = await ready;
  if (!FS) throw new Error('h5wasm FS not initialized');

  const filename = `${fileKey}${extension}`;
  // A file only ever appears under this name complete — `publishToFS` renames it into place — so
  // finding one is enough on its own.
  try {
    FS.stat(filename);
    return { filename, remote: null };
  } catch {
    /* not in FS yet */
  }

  if (await restoreFromCache({ FS, cache, url, filename })) return { filename, remote: null };

  const entry = inParts && RemoteFile.entryOf(cache, url, inParts.reader);
  const restored = entry && (await RemoteFile.restore(entry, inParts.request));
  if (restored) {
    restored.mount(FS, filename);
    return { filename, remote: restored };
  }

  const stall = watchForStall();
  // Apart from the stall's, so that stopping the download for another reason isn't reported as a stall.
  const abort = new AbortController();
  const signal = AbortSignal.any([stall.signal, abort.signal]);
  let stored: Promise<boolean> | null = null;
  try {
    const start = entry
      ? await fetchStart({ url, headers }, inParts.aboveBytes, signal, stall.alive)
      : null;
    stall.alive();
    if (start && start.size > MAX_ASSET_BYTES) throw tooLargeError(start.size, true);
    if (entry && start && start.size > inParts.aboveBytes) {
      const remote = RemoteFile.begin(start, entry, inParts.request);
      remote.mount(FS, filename);
      return { filename, remote };
    }
    const fresh =
      (start && (await fetchRest(start, signal))) ?? (await fetch(url, { headers, signal }));
    stall.alive();
    if (!fresh.ok) {
      throw new AssetFetchError(fresh.status, `Asset fetch failed (${fresh.status})`);
    }
    if (!fresh.body) {
      throw new AssetFetchError(0, 'Asset response has no body stream');
    }
    const total = contentLength(fresh);
    // Cheapest place to stop: the server has told us the size and we have not
    // written a byte yet.
    if (total && total > MAX_ASSET_BYTES) throw tooLargeError(total, true);

    // Stream the *live network response* into the FS while tee-ing a second branch into
    // CacheStorage, so progress reflects the actual download (not a fast local cache read). The
    // network is the bottleneck, so the tee's buffers stay near-empty and memory stays at ~chunk +
    // final file size.
    //
    // Only a response that declares its length is cached at all: the entry is checked against that
    // length on the way back out, and one carrying no length could not be told apart from a
    // truncated copy of itself.
    let body = fresh.body;
    if (total) {
      const [toFs, toCache] = fresh.body.tee();
      // Best-effort cross-session cache: `writeEntry` never rejects, and a failed write just
      // re-downloads.
      stored = writeEntry(cache, url, toCache, total);
      body = toFs;
    }

    try {
      await streamToFS({ FS, filename, body, total, onProgress, onChunk: stall.alive });
    } catch (err) {
      // The FS write can fail with the download still going, and the tee would then buffer the
      // rest of it for this branch, so it is stopped first. Whatever the cache took is a partial
      // or a bad copy, so the delete waits for the write, which is otherwise free to land after it.
      abort.abort();
      await stored;
      await deleteEntry(cache, url);
      throw err;
    }
  } catch (err) {
    // However the abort surfaced, as the read's rejection or the fetch's, it says why.
    throw stall.signal.aborted ? stall.signal.reason : err;
  } finally {
    stall.stop();
  }

  // Awaited: a second population stored in the same file opens its own worker as soon as this one
  // is released, and `cache.match` cannot see an entry whose put has not committed. Returning
  // first costs a second download of the whole file.
  await stored;

  return { filename, remote: null };
}

/**
 * Write an already-downloaded buffer to the Emscripten FS, skipping if already present.
 * Prefer `fetchToFS` where the worker can do the download itself — this keeps the whole file
 * in memory on top of the copy in the FS.
 *
 * Like `fetchToFS`, this hands back only the filename; clean up through `unlinkFromFS` so the
 * FS handle stays inside this module.
 *
 * Held to the same size and signature conditions as the streaming path, because this module — not
 * its callers — owns which bytes may enter the WASM FS. Checked before `publishToFS`, since a file
 * published under the final name is one later readers take as complete.
 */
export async function writeToFS(
  fileKey: string,
  buffer: ArrayBuffer,
  extension = '.h5'
): Promise<{ filename: string }> {
  const { FS } = await ready;
  if (!FS) throw new Error('h5wasm FS not initialized');
  if (buffer.byteLength > MAX_ASSET_BYTES) throw tooLargeError(buffer.byteLength, true);

  const head = new Uint8Array(buffer, 0, Math.min(HDF5_SIGNATURE.length, buffer.byteLength));
  if (!isHDF5Signature(head)) {
    throw new AssetFetchError(0, 'Asset is not an HDF5 file');
  }
  const filename = `${fileKey}${extension}`;

  try {
    FS.stat(filename);
  } catch {
    await publishToFS(FS, filename, (partial) => FS.writeFile(partial, new Uint8Array(buffer)));
  }

  return { filename };
}

export async function unlinkFromFS(filename: string): Promise<void> {
  const { FS } = await ready;
  if (!FS) return;
  try {
    FS.unlink(filename);
  } catch {
    /* file already gone */
  }
}
