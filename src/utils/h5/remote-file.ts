/**
 * @file Opens a very big file without downloading all of it.
 *
 * It works like a video: you get the part you need now, and the rest later or never. h5wasm, the
 * library that reads these files, does not notice. For h5wasm it is a normal file on disk.
 *
 * It also takes care of the boring parts:
 * - it downloads a few pieces at a time, and tries again when one fails
 * - it asks for a new link when the old one stops working
 * - it keeps the pieces in the browser, so the next visit is faster
 *
 * It runs only in a web worker, which is code that runs beside the page, not in it.
 *
 * @example
 * const file = RemoteFile.begin(start, entry, request);
 * file.mount(FS, 'nodes.h5'); // now h5wasm can see it
 * await file.load([{ start: 0, end: 1_000_000 }]); // get the first million bytes
 * const nodes = file.checked(() => new File('nodes.h5', 'r').get('nodes')); // read them
 * await file.save(); // keep them for the next visit
 */

import {
  type CacheBounds,
  deleteEntry,
  packEntry,
  readEntry,
  unpackEntry,
  versionedKey,
  writeEntry,
} from '@/utils/asset-cache';
import {
  AssetFetchError,
  contentLength,
  hdf5SizeOf,
  RemoteReadError,
  STALL_MS,
  watchForStall,
} from '@/utils/h5/download';

import type { ready } from 'h5wasm';

/** The bytes of a file from `start` up to `end`, `end` not included. */
export type TByteRange = { start: number; end: number };

/** Where to ask for a file, and with which headers. */
export type TDownloadRequest = { url: string; headers: Record<string, string> };

/** The first bytes of a file, its whole size, and the address that answered. */
export type TFileStart = {
  head: Uint8Array<ArrayBuffer>;
  size: number;
  link: TDownloadRequest;
};

type TPart = { range: TByteRange; taken: () => void; failed: (error: unknown) => void };

type TEntry = { cache: CacheBounds; key: string };

type TBlocksHeader = { version: string; size: number; runs: [first: number, count: number][] };

type TEmscriptenFS = Awaited<typeof ready>['FS'];

interface IFileNode {
  stream_ops: Record<string, unknown>;
}

interface IFileNodes {
  createFile(
    parent: string,
    name: string,
    properties: object,
    canRead: boolean,
    canWrite: boolean
  ): IFileNode;
  ErrnoError: new (errno: number) => Error;
}

const START_BYTES = 256 * 1024;
const BLOCK_BYTES = 8 * 1024;
const LEAST_FETCH_BYTES = 64 * 1024;
const BULK_FETCH_BYTES = 4 * 1024 * 1024;
const PART_BYTES = 1024 * 1024;
const PARTS_AT_ONCE = 6;
const ATTEMPTS = 3;
const RETRY_AFTER_MS = 500;
const SAVE_AFTER_BYTES = 1024 * 1024;
const SAVE_AFTER_SHARE = 1 / 8;
const MOST_SAVED_BYTES = 256 * 1024 * 1024;
const LINK_FRESH_MS = 5 * 60 * 1000;
const BLOCKS_PARAM = 'blocks';
const BLOCKS_VERSION = '202612271';
const IO_ERROR = 29;

const HttpStatus = {
  PartialContent: 206,
  Unauthorized: 401,
  Forbidden: 403,
  TooManyRequests: 429,
  ServerError: 500,
} as const;

function readError(status: number): RemoteReadError {
  return new RemoteReadError(
    status,
    status ? `Asset fetch failed (${status})` : 'Asset fetch failed'
  );
}

function asReadError(error: unknown): RemoteReadError {
  if (error instanceof RemoteReadError) return error;
  if (error instanceof AssetFetchError) return new RemoteReadError(error.status, error.message);
  return readError(0);
}

const blockOf = (position: number) => Math.floor(position / BLOCK_BYTES);

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function split({ start, end }: TByteRange): TByteRange[] {
  const count = Math.ceil((end - start) / PART_BYTES);
  const step = Math.ceil((end - start) / count / BLOCK_BYTES) * BLOCK_BYTES;
  const parts: TByteRange[] = [];
  for (let at = start; at < end; at += step) {
    parts.push({ start: at, end: Math.min(end, at + step) });
  }
  return parts;
}

async function bodyOf(
  response: Response,
  length: number,
  onBytes: (received: Uint8Array) => void
): Promise<Uint8Array<ArrayBuffer>> {
  const reader = response.body?.getReader();
  if (!reader) throw readError(0);
  const bytes = new Uint8Array(length);
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (received + value.byteLength > length) throw readError(response.status);
    bytes.set(value, received);
    received += value.byteLength;
    onBytes(bytes.subarray(0, received));
  }
  if (received < length) throw readError(0);
  return bytes;
}

function linkOf(response: Response, { url, headers }: TDownloadRequest): TDownloadRequest {
  return { url: response.url || url, headers: response.redirected ? {} : headers };
}

async function fetchRange(
  { url, headers }: TDownloadRequest,
  range: string,
  signal: AbortSignal
): Promise<Response> {
  const response = await fetch(url, {
    headers: { ...headers, Range: `bytes=${range}` },
    cache: 'no-store',
    signal,
  });
  if (response.status === HttpStatus.PartialContent) return response;
  await response.body?.cancel();
  throw readError(response.status);
}

function openConnections(link: TDownloadRequest, signal: AbortSignal): void {
  for (let open = 1; open < PARTS_AT_ONCE; open++) {
    fetchRange(link, '0-0', signal)
      .then((response) => response.arrayBuffer())
      .catch(() => {});
  }
}

/**
 * Reads the start of an HDF5 file with a range request, and the file's size from its header. For a
 * file to read in parts, it also opens the connections that the next requests use.
 *
 * @param inPartsAbove - the size in bytes above which the file is read in parts
 * @param onChunk - told each time bytes arrive
 * @returns null when the storage refuses ranges, the size is not known or the request fails: the
 * caller then downloads the file whole
 */
export async function fetchStart(
  asked: TDownloadRequest,
  inPartsAbove: number,
  signal: AbortSignal,
  onChunk?: () => void
): Promise<TFileStart | null> {
  try {
    const response = await fetchRange(asked, `0-${START_BYTES - 1}`, signal);
    const link = linkOf(response, asked);
    let sized = false;
    const head = await bodyOf(response, contentLength(response) ?? START_BYTES, (received) => {
      onChunk?.();
      const known = sized ? null : hdf5SizeOf(received);
      if (known === null) return;
      sized = true;
      if (known > inPartsAbove) openConnections(link, signal);
    });
    const size = hdf5SizeOf(head);
    if (size === null || head.byteLength < Math.min(size, START_BYTES)) return null;
    return { head, size, link };
  } catch {
    return null;
  }
}

/**
 * The whole of a small file as one response: the start already read, then the rest. Its length is
 * the size that the file's header gives, so a download that was cut is noticed.
 *
 * @returns null when the rest cannot be read: the caller then downloads the file whole
 */
export async function fetchRest(
  { head, size, link }: TFileStart,
  signal: AbortSignal
): Promise<Response | null> {
  if (size <= head.byteLength) {
    return new Response(head, { headers: { 'content-length': String(head.byteLength) } });
  }
  try {
    const { body } = await fetchRange(link, `${head.byteLength}-${size - 1}`, signal);
    return new Response(body && joined(head, body), {
      headers: { 'content-length': String(size) },
    });
  } catch {
    return null;
  }
}

function joined(
  head: Uint8Array<ArrayBuffer>,
  rest: ReadableStream<Uint8Array<ArrayBuffer>>
): ReadableStream<Uint8Array<ArrayBuffer>> {
  const { readable, writable } = new TransformStream<
    Uint8Array<ArrayBuffer>,
    Uint8Array<ArrayBuffer>
  >({
    start: (controller) => controller.enqueue(head),
  });
  rest.pipeTo(writable).catch(() => {});
  return readable;
}

/**
 * An HDF5 file read in parts over HTTP, for a file too large to download before it is used.
 *
 * h5wasm opens it like a file on disk, but only the blocks that were asked for are in memory. Ask
 * for the ranges with `load`, then read them with h5wasm. A block that h5wasm reads and that is not
 * there is fetched on the spot with a synchronous request, which only a worker can make.
 *
 * A request that fails is tried again up to `ATTEMPTS` times, and a download link that has ended is
 * renewed. The blocks can be kept for the next visit (`save`, `restore`).
 */
export class RemoteFile {
  /** The size of the whole file in bytes. */
  readonly size: number;
  /** Whether it started from the blocks an earlier visit kept. */
  readonly restored: boolean;
  private readonly entry: TEntry;
  private readonly request: () => Promise<TDownloadRequest>;
  private readonly blocks = new Map<number, Uint8Array>();
  private readonly closing = new AbortController();
  private link: TDownloadRequest | null = null;
  private linkedAt = 0;
  private linking: Promise<TDownloadRequest> | null = null;
  private queue: TPart[] = [];
  private active = 0;
  private holds = 0;
  private idlers: (() => void)[] = [];
  private failure: RemoteReadError | null = null;
  private probe: { bytes: number; start: number | null } | null = null;
  private leastNow = LEAST_FETCH_BYTES;
  private unsaved = 0;
  private saving: Promise<void> = Promise.resolve();

  private constructor(
    size: number,
    entry: TEntry,
    request: () => Promise<TDownloadRequest>,
    restored: boolean
  ) {
    this.size = size;
    this.entry = entry;
    this.request = request;
    this.restored = restored;
  }

  /**
   * Where the blocks of the file at `url` are kept between visits.
   *
   * @param reader - who reads the file: each reader needs other blocks and keeps its own
   */
  static entryOf(cache: CacheBounds, url: string, reader: string): TEntry {
    return { cache, key: versionedKey(url, BLOCKS_PARAM, `${BLOCKS_VERSION}-${reader}`) };
  }

  /**
   * A file that starts from what `fetchStart` read.
   *
   * @param request - gives a new download link when the current one has ended
   */
  static begin(
    { head, size, link }: TFileStart,
    entry: TEntry,
    request: () => Promise<TDownloadRequest>
  ): RemoteFile {
    const file = new RemoteFile(size, entry, request, false);
    file.setLink(link);
    file.store(0, head);
    return file;
  }

  /**
   * The file with the blocks an earlier visit kept, or null when there are none that can be used.
   */
  static async restore(
    entry: TEntry,
    request: () => Promise<TDownloadRequest>
  ): Promise<RemoteFile | null> {
    const buffer = await readEntry(entry.cache, entry.key);
    if (!buffer) return null;
    const file = RemoteFile.unpacked(buffer, entry, request);
    if (!file) await deleteEntry(entry.cache, entry.key);
    return file;
  }

  private static unpacked(
    buffer: ArrayBuffer,
    entry: TEntry,
    request: () => Promise<TDownloadRequest>
  ): RemoteFile | null {
    try {
      const unpacked = unpackEntry<TBlocksHeader>(buffer, BLOCKS_VERSION);
      if (!unpacked) return null;
      const { size, runs } = unpacked.header;
      const file = new RemoteFile(size, entry, request, true);
      for (const [first, count] of runs) {
        const start = first * BLOCK_BYTES;
        const length = Math.min(count * BLOCK_BYTES, size - start);
        file.store(start, new Uint8Array(buffer, unpacked.next(length), length));
      }
      file.unsaved = 0;
      const head = file.blocks.get(0);
      return head && hdf5SizeOf(head) === size ? file : null;
    } catch {
      return null;
    }
  }

  /** Puts the file in h5wasm's file system, where `new File(filename)` opens it. */
  mount(FS: NonNullable<TEmscriptenFS>, filename: string): void {
    const { createFile, ErrnoError } = FS as unknown as IFileNodes;
    const node = createFile('/', filename, {}, true, false);
    Object.defineProperty(node, 'usedBytes', { get: () => this.size });
    node.stream_ops = {
      ...node.stream_ops,
      read: (
        _stream: unknown,
        target: ArrayBufferView,
        offset: number,
        length: number,
        position: number
      ) => {
        const end = Math.min(position + length, this.size);
        if (end <= position) return 0;
        try {
          this.read(
            new Uint8Array(target.buffer, target.byteOffset + offset, end - position),
            position
          );
        } catch (error) {
          this.failure ??= asReadError(error);
          throw new ErrnoError(IO_ERROR);
        }
        return end - position;
      },
    };
  }

  /** Stops the downloads and frees the memory. The file cannot be read any more. */
  close(): void {
    this.closing.abort();
    for (const part of this.queue.splice(0)) part.failed(readError(0));
    this.blocks.clear();
  }

  /**
   * Where in the file the values that `read` asks for begin. `read` gets zeros, not the values.
   *
   * @param bytes - how many bytes h5wasm asks for at once in that read, to know it from its other
   * reads
   * @returns null when h5wasm made no read of that size
   */
  placeOf(bytes: number, read: () => unknown): number | null {
    const probe = { bytes, start: null };
    this.probe = probe;
    try {
      read();
    } finally {
      this.probe = null;
    }
    return probe.start;
  }

  /** Whether all the bytes of the range are in memory. */
  has(range: TByteRange): boolean {
    return this.gapsOf([range]).length === 0;
  }

  /** How many bytes `load` would download for these ranges. */
  lacks(ranges: readonly TByteRange[]): number {
    return this.partsOf(ranges).reduce((sum, { start, end }) => sum + end - start, 0);
  }

  /** A copy of a range that is in memory. A byte that is not there reads as 0. */
  bytes({ start, end }: TByteRange): Uint8Array<ArrayBuffer> {
    const bytes = new Uint8Array(end - start);
    this.copy(bytes, start);
    return bytes;
  }

  /**
   * Downloads what the ranges still lack, several parts at a time.
   *
   * @param options.first - go before the parts that already wait
   * @param options.onBytes - told the size of each part as it comes in
   * @throws RemoteReadError when a part cannot be read
   */
  async load(
    ranges: readonly TByteRange[],
    { first = false, onBytes }: { first?: boolean; onBytes?: (bytes: number) => void } = {}
  ): Promise<void> {
    const queued: TPart[] = [];
    const loaded = this.partsOf(ranges).map((range) =>
      new Promise<void>((taken, failed) => {
        queued.push({ range, taken, failed });
      }).then(() => onBytes?.(range.end - range.start))
    );
    this.queue = first ? [...queued, ...this.queue] : [...this.queue, ...queued];
    this.pump();
    await Promise.all(loaded);
  }

  /**
   * Runs code that reads the file with h5wasm, and throws the download's own error when a block
   * could not be fetched. h5wasm does not pass that error on.
   *
   * @throws RemoteReadError when a block could not be fetched
   */
  checked<T>(run: () => T): T {
    this.failure = null;
    try {
      const value = run();
      if (this.failure) throw this.failure;
      return value;
    } catch (error) {
      throw this.failure ?? error;
    }
  }

  /**
   * Like `checked`, for a read whose blocks are not all in memory: h5wasm fetches them one after
   * the other, so the other downloads stop until it is done.
   *
   * @param options.inBulk - fetch larger pieces, for a column that is read whole
   */
  async alone<T>(run: () => T, { inBulk = false } = {}): Promise<T> {
    this.holds += 1;
    try {
      if (this.active > 0) await new Promise<void>((resolve) => this.idlers.push(resolve));
      this.leastNow = inBulk ? BULK_FETCH_BYTES : LEAST_FETCH_BYTES;
      return this.checked(run);
    } finally {
      this.leastNow = LEAST_FETCH_BYTES;
      this.holds -= 1;
      this.pump();
    }
  }

  /**
   * Renews a download link older than `LINK_FRESH_MS`. Call it before `alone`, which cannot renew
   * one.
   */
  async linked(): Promise<void> {
    if (!this.link || Date.now() - this.linkedAt > LINK_FRESH_MS) await this.renewed(this.link);
  }

  /** Deletes what was kept for the next visit. */
  forget(): Promise<void> {
    return deleteEntry(this.entry.cache, this.entry.key);
  }

  /**
   * Keeps the blocks for the next visit. It does nothing while few of them are new, or when they
   * are too large to keep.
   */
  save(): Promise<void> {
    const held = this.blocks.size * BLOCK_BYTES;
    const least = Math.max(SAVE_AFTER_BYTES, held * SAVE_AFTER_SHARE);
    if (this.unsaved < least || held > MOST_SAVED_BYTES) return this.saving;
    this.unsaved = 0;
    this.saving = this.saving.then(() => this.write()).catch(() => {});
    return this.saving;
  }

  private async write(): Promise<void> {
    const runs: [first: number, count: number][] = [];
    const arrays: Uint8Array[] = [];
    for (const block of [...this.blocks.keys()].sort((a, b) => a - b)) {
      const bytes = this.blocks.get(block);
      if (!bytes) continue;
      const run = runs.at(-1);
      if (run && run[0] + run[1] === block) run[1] += 1;
      else runs.push([block, 1]);
      const last = arrays.at(-1);
      if (last?.buffer === bytes.buffer && last.byteOffset + last.byteLength === bytes.byteOffset) {
        arrays[arrays.length - 1] = new Uint8Array(
          last.buffer,
          last.byteOffset,
          last.byteLength + bytes.byteLength
        );
      } else arrays.push(bytes);
    }
    const header: TBlocksHeader = { version: BLOCKS_VERSION, size: this.size, runs };
    const body = packEntry(header, arrays);
    await writeEntry(this.entry.cache, this.entry.key, body, body.size);
  }

  private setLink(link: TDownloadRequest): TDownloadRequest {
    this.link = link;
    this.linkedAt = Date.now();
    return link;
  }

  private renewed(ended: TDownloadRequest | null): Promise<TDownloadRequest> {
    if (this.link && this.link !== ended) return Promise.resolve(this.link);
    this.linking ??= this.askForLink().finally(() => {
      this.linking = null;
    });
    return this.linking;
  }

  private async askForLink(): Promise<TDownloadRequest> {
    const asked = await this.request();
    const stall = watchForStall();
    try {
      const signal = AbortSignal.any([stall.signal, this.closing.signal]);
      const response = await fetchRange(asked, `0-${BLOCK_BYTES - 1}`, signal);
      const head = new Uint8Array(await response.arrayBuffer());
      const kept = this.blocks.get(0);
      if (kept?.some((byte, i) => byte !== head[i])) {
        await this.forget();
        throw readError(0);
      }
      return this.setLink(linkOf(response, asked));
    } finally {
      stall.stop();
    }
  }

  private store(start: number, bytes: Uint8Array): void {
    const first = blockOf(start);
    for (let at = 0; at < bytes.byteLength; at += BLOCK_BYTES) {
      this.blocks.set(first + at / BLOCK_BYTES, bytes.subarray(at, at + BLOCK_BYTES));
    }
    this.unsaved += bytes.byteLength;
  }

  private copy(target: Uint8Array, position: number): void {
    const end = position + target.byteLength;
    let at = position;
    while (at < end) {
      const block = blockOf(at);
      const from = at - block * BLOCK_BYTES;
      const bytes = this.blocks.get(block)?.subarray(from, from + end - at);
      if (bytes) target.set(bytes, at - position);
      at += BLOCK_BYTES - from;
    }
  }

  private read(target: Uint8Array, position: number): void {
    if (this.probe?.bytes === target.byteLength) {
      this.probe.start = position;
      target.fill(0);
      return;
    }
    const range = { start: position, end: position + target.byteLength };
    for (const gap of this.gapsOf([range])) this.loadNow(gap);
    this.copy(target, position);
  }

  private gapsOf(ranges: readonly TByteRange[]): TByteRange[] {
    const gaps: TByteRange[] = [];
    for (const range of [...ranges].sort((a, b) => a.start - b.start)) {
      const end = Math.min(range.end, this.size);
      for (let block = blockOf(range.start); block * BLOCK_BYTES < end; block++) {
        if (this.blocks.has(block)) continue;
        const start = block * BLOCK_BYTES;
        const last = gaps.at(-1);
        const to = Math.min(start + BLOCK_BYTES, this.size);
        if (last && start - last.end <= LEAST_FETCH_BYTES) last.end = Math.max(last.end, to);
        else gaps.push({ start, end: to });
      }
    }
    return gaps;
  }

  private partsOf(ranges: readonly TByteRange[]): TByteRange[] {
    return this.gapsOf(ranges).flatMap((gap) =>
      split({ start: gap.start, end: this.reach(gap, LEAST_FETCH_BYTES) })
    );
  }

  private reach({ start, end }: TByteRange, least: number): number {
    return Math.min(this.size, Math.max(end, start + least));
  }

  private loadNow(gap: TByteRange): void {
    const range = { start: gap.start, end: this.reach(gap, this.leastNow) };
    this.store(range.start, this.fetchNow(range));
  }

  private fetchNow({ start, end }: TByteRange): Uint8Array {
    const { link } = this;
    if (!link) throw readError(0);
    for (let attempt = 1; ; attempt++) {
      const request = new XMLHttpRequest();
      request.open('GET', link.url, false);
      request.responseType = 'arraybuffer';
      request.timeout = STALL_MS * Math.max(1, (end - start) / PART_BYTES);
      for (const [name, value] of Object.entries(link.headers)) {
        request.setRequestHeader(name, value);
      }
      request.setRequestHeader('Range', `bytes=${start}-${end - 1}`);
      try {
        request.send();
      } catch {
        if (attempt < ATTEMPTS) continue;
        throw readError(0);
      }
      const bytes: ArrayBuffer | null = request.response;
      if (request.status === HttpStatus.PartialContent && bytes?.byteLength === end - start) {
        return new Uint8Array(bytes);
      }
      if (attempt === ATTEMPTS || !passing(request.status)) throw readError(request.status);
    }
  }

  private pump(): void {
    while (this.holds === 0 && this.active < PARTS_AT_ONCE) {
      const part = this.queue.shift();
      if (!part) return;
      this.active += 1;
      this.take(part.range)
        .then(part.taken, part.failed)
        .finally(() => {
          this.active -= 1;
          if (this.active === 0) for (const idler of this.idlers.splice(0)) idler();
          this.pump();
        });
    }
  }

  private async take(range: TByteRange): Promise<void> {
    if (this.has(range)) return;
    this.store(range.start, await this.fetchPart(range));
  }

  private async fetchPart({ start, end }: TByteRange): Promise<Uint8Array> {
    let renewals = 0;
    for (let attempt = 1; ; attempt++) {
      const stall = watchForStall();
      let link = this.link;
      try {
        link ??= await this.renewed(null);
        const signal = AbortSignal.any([stall.signal, this.closing.signal]);
        const response = await fetchRange(link, `${start}-${end - 1}`, signal);
        return await bodyOf(response, end - start, stall.alive);
      } catch (error) {
        const failure = asReadError(stall.signal.aborted ? stall.signal.reason : error);
        if (this.closing.signal.aborted) throw failure;
        if (ended(failure.status) && renewals === 0) {
          renewals += 1;
          await this.renewed(link);
          continue;
        }
        if (attempt >= ATTEMPTS || !passing(failure.status)) throw failure;
        await wait(attempt * RETRY_AFTER_MS);
      } finally {
        stall.stop();
      }
    }
  }
}

function ended(status: number): boolean {
  return status === HttpStatus.Forbidden || status === HttpStatus.Unauthorized;
}

function passing(status: number): boolean {
  return status === 0 || status === HttpStatus.TooManyRequests || status >= HttpStatus.ServerError;
}
