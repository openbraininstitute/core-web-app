/**
 * Loading an EM mesh, on the page: the stand-in first, then the full detail.
 *
 * The decode worker downloads the GLB, while it compiles Draco's WASM and the stand-in worker starts; a stand-in cached
 * by an earlier visit shows at once. The header decides whether the mesh fits (`checkBudget`). Then, one tab at a time,
 * the decode worker decodes and is terminated, the stand-in worker makes the stand-in and hands the mesh back, and the
 * build worker packs the full mesh. Each worker's arrays reach the next through the page, transferred: the peak is
 * Draco's, never two workers' at once.
 *
 * Where a visit before kept the full mesh, its cache gives it back instead: nothing is downloaded, decoded or built, and
 * a stand-in its own cache has none of, of another size say, is made from the full mesh.
 */
import * as Comlink from 'comlink';

import { type WorkerHandle, wrapWorker } from '@/features/viewer-3d/load/worker-handle';
import { errorMessage } from '@/utils/error';

import { type Budget, BudgetKind, checkBudget, type Device } from './budget';
import { chunkArrays, packedBuffers } from './chunks';
import { DownloadKind } from './download';
import { readStandIn, storeStandIn } from './stand-in-cache';
import {
  type BuildApi,
  type DecodeApi,
  type FullCacheApi,
  type MadeStandIn,
  meshBuffers,
  type StandInApi,
} from './worker-apis';

import type { DownloadRequest } from './download';
import type { MeshHeader } from './glb';
import type { DecodedMesh, PackedChunk, PackedMesh, StandIn, Timing } from './types';

/** Held from the decode until the full mesh is built, so that two tabs don't reach their peaks together. */
export const DECODE_LOCK = 'em-mesh-decode';

export interface Workers {
  decode(): WorkerHandle<DecodeApi>;
  standIn(): WorkerHandle<StandInApi>;
  build(): WorkerHandle<BuildApi>;
  fullCache(): WorkerHandle<FullCacheApi>;
}

const browserWorkers: Workers = {
  decode: () =>
    wrapWorker(new Worker(new URL('./decode.worker.ts', import.meta.url), { type: 'module' })),
  standIn: () =>
    wrapWorker(new Worker(new URL('./stand-in.worker.ts', import.meta.url), { type: 'module' })),
  build: () =>
    wrapWorker(new Worker(new URL('./build.worker.ts', import.meta.url), { type: 'module' })),
  fullCache: () =>
    wrapWorker(new Worker(new URL('./full-cache.worker.ts', import.meta.url), { type: 'module' })),
};

/** Where loading failed: a failure after the stand-in leaves it on show. */
export type Stage = 'download' | 'decode' | 'stand-in' | 'full';

export class LoadError extends Error {
  constructor(
    readonly stage: Stage,
    cause: unknown
  ) {
    super(errorMessage(cause), { cause });
    this.name = 'LoadError';
  }
}

/** What the Debug menu shows of a load. */
export interface LoadReport {
  header: MeshHeader | null;
  budget: Budget | null;
  /** Where the GLB came from; null until it is in, and where the meshes came from their caches. */
  glbFrom: 'cache' | 'network' | null;
  standInFrom: 'cache' | 'build' | null;
  fullFrom: 'cache' | 'build' | null;
  dracoBits: number | null;
  dracoHeapBytes: number | null;
  meshoptHeapBytes: number | null;
  timings: Timing[];
}

export interface LoadOptions {
  request: DownloadRequest;
  device: Device;
  /** Load a mesh over the device's budget all the same: the user said so. */
  ignoreBudget?: boolean;
  /** Settles once the view is seen, which the decode waits for: a tab opened in the background only downloads. */
  seen?: Promise<void>;
  signal: AbortSignal;
  workers?: Workers;
  /** The most triangles the stand-in has. */
  standInTriangles: number;
  /** Take only meshes that know their centre: one cached without it is a miss, made again. */
  centred?: boolean;
  standIns?: {
    read(downloadUrl: string, triangles: number): Promise<StandIn | null>;
    /** `encoded` is the stand-in as `encodeStandIn` makes it. */
    store(downloadUrl: string, triangles: number, encoded: Blob): Promise<unknown>;
  };
}

export interface LoadCallbacks {
  /** A step of the load starts. */
  onStage?(stage: Stage): void;
  onProgress?(received: number, total: number): void;
  onReport?(report: LoadReport): void;
  onStandIn(standIn: StandIn, report: LoadReport): void;
  onFull(mesh: PackedMesh, report: LoadReport): void;
}

export const LoadOutcomeKind = {
  Loaded: 'loaded',
  Refused: 'refused',
} as const;

export type LoadOutcome =
  | { kind: typeof LoadOutcomeKind.Loaded }
  | { kind: typeof LoadOutcomeKind.Refused; budget: Budget };

const abortError = () => new DOMException('The load was aborted', 'AbortError');

export async function loadEmMesh(
  options: LoadOptions,
  callbacks: LoadCallbacks
): Promise<LoadOutcome> {
  const { request, signal, standInTriangles: triangles } = options;
  const workers = options.workers ?? browserWorkers;
  const standIns = options.standIns ?? { read: readStandIn, store: storeStandIn };
  const report: LoadReport = {
    header: null,
    budget: null,
    glbFrom: null,
    standInFrom: null,
    fullFrom: null,
    dracoBits: null,
    dracoHeapBytes: null,
    meshoptHeapBytes: null,
    timings: [],
  };
  const usable = <T extends PackedMesh>(mesh: T | null): T | null =>
    options.centred && mesh && !mesh.centre ? null : mesh;
  const snapshot = (): LoadReport => ({ ...report, timings: [...report.timings] });
  const tell = () => callbacks.onReport?.(snapshot());
  const live = new Set<WorkerHandle<unknown>>();
  const start = <T>(make: () => WorkerHandle<T>): WorkerHandle<T> => {
    const worker = make();
    live.add(worker as WorkerHandle<unknown>);
    return worker;
  };
  // Once only: a second terminate() throws, as Comlink's proxy is released.
  const stop = (worker: WorkerHandle<unknown>) => {
    if (live.delete(worker)) worker.terminate();
  };
  // Every step's race leaves a reaction on `aborted` holding its result: the listener goes when the load is done, or
  // the signal would keep the full mesh's arrays alive for as long as it lives.
  let onAbort = () => {};
  const aborted = new Promise<never>((_, reject) => {
    onAbort = () => reject(abortError());
    if (signal.aborted) onAbort();
    signal.addEventListener('abort', onAbort, { once: true });
  });
  aborted.catch(() => {});
  /** The call, unless the load is aborted or the worker dies first; a failure is the stage's. */
  const step = async <T>(
    stage: Stage,
    worker: WorkerHandle<unknown>,
    call: Promise<T>
  ): Promise<T> => {
    callbacks.onStage?.(stage);
    const t0 = performance.now();
    try {
      return await Promise.race([call, worker.died, aborted]);
    } catch (e) {
      throw signal.aborted ? abortError() : new LoadError(stage, e);
    } finally {
      report.timings.push({ step: stage, ms: performance.now() - t0 });
    }
  };

  let finished = false;
  try {
    const decoder = start(workers.decode);
    decoder.api.warmUp().catch(() => {});
    const fullCache = start(workers.fullCache);
    const hasFull = Promise.race([fullCache.api.has(request.url), fullCache.died, aborted]).catch(
      () => false
    );
    let standInWorker: WorkerHandle<StandInApi> | null = null;
    const cached = standIns
      .read(request.url, triangles)
      .catch(() => null)
      .then((found) => {
        const standIn = usable(found);
        if (finished) return null;
        if (standIn) {
          report.standInFrom = 'cache';
          callbacks.onStandIn(standIn, snapshot());
        } else standInWorker = start(workers.standIn);
        return standIn;
      });

    const hooks = Comlink.proxy({
      onProgress: (received: number, total: number) => callbacks.onProgress?.(received, total),
      onHeader: (header: MeshHeader) => {
        report.header = header;
        report.budget = checkBudget(header, options.device);
        tell();
        return (
          report.budget.kind === BudgetKind.Ok ||
          (report.budget.kind === BudgetKind.OverBudget && options.ignoreBudget === true)
        );
      },
    });
    const downloading = step('download', decoder, decoder.api.download(request, hooks));
    downloading.catch(() => {});
    // The full mesh, as a visit before kept it: a cached stand-in with no error is the whole mesh, and otherwise the full
    // mesh's own cache is read, as soon as it says it has it, while the stand-in's is read and the GLB comes in. Where
    // either has it, the download can stop, and nothing is decoded or built. A download that fails first, offline say,
    // or a mesh refused at its header leaves it to the caches all the same.
    const restored = hasFull.then((has) =>
      has && live.has(fullCache)
        ? step('full', fullCache, fullCache.api.restore(request.url)).then(usable, () => null)
        : null
    );
    const fromCache = cached.then(async (standIn) => {
      if (standIn?.errorUm === 0) {
        stop(fullCache);
        return standIn;
      }
      if (finished) return null;
      const full = await restored;
      stop(fullCache);
      return full;
    });
    const quick = await Promise.race([
      fromCache,
      downloading.then(
        () => null,
        () => fromCache
      ),
      aborted,
    ]);

    /** The stand-in made, shown, and kept for the next visit. */
    const showMade = (made: MadeStandIn) => {
      report.standInFrom = 'build';
      report.meshoptHeapBytes = made.heapBytes;
      report.timings.push(...made.timings);
      tell();
      callbacks.onStandIn(made.standIn, snapshot());
      if (made.encoded) standIns.store(request.url, triangles, made.encoded).catch(() => {});
      // The load holds on to each step's result until it ends: not to this copy.
      made.encoded = null;
    };
    /** A tab opened in the background downloads, or reads its caches, but makes nothing until the view is seen. */
    const whenSeen = async () => {
      if (!options.seen) return;
      const t0 = performance.now();
      await Promise.race([options.seen, aborted]);
      report.timings.push({ step: 'unseen', ms: performance.now() - t0 });
    };
    /**
     * The stand-in its cache had none of, made from the full mesh, shown; the full mesh comes back with it. With no more
     * triangles than a stand-in has, the full mesh is its own stand-in, whole, and kept in its cache already.
     */
    const standInFrom = async (full: PackedMesh): Promise<PackedMesh> => {
      if (full.triangles <= triangles) {
        const whole: StandIn = { ...full, errorUm: 0 };
        report.standInFrom = 'cache';
        callbacks.onStandIn(whole, snapshot());
        return whole;
      }
      await whenSeen();
      return oneAtATime(signal, async () => {
        const worker = standInWorker ?? start(workers.standIn);
        const made = await step(
          'stand-in',
          worker,
          worker.api.fromFull(Comlink.transfer(full, packedBuffers(full)), triangles)
        );
        stop(worker);
        showMade(made);
        return made.full;
      });
    };
    const fromCaches = async (cachedFull: PackedMesh) => {
      stop(decoder);
      const full = (await cached) ? cachedFull : await standInFrom(cachedFull);
      report.fullFrom = 'cache';
      tell();
      callbacks.onFull(full, snapshot());
      return { kind: LoadOutcomeKind.Loaded } as const;
    };
    // Awaited, or the finally would stop the workers making the stand-in.
    if (quick) return await fromCaches(quick);
    const downloaded = await downloading;
    if (downloaded.kind === DownloadKind.Done)
      report.glbFrom = downloaded.fromCache ? 'cache' : 'network';
    const standInFromCache = await cached;
    const full = await Promise.race([fromCache, aborted]);
    if (full) return await fromCaches(full);
    if (downloaded.kind === DownloadKind.Stopped && report.budget)
      return { kind: LoadOutcomeKind.Refused, budget: report.budget };

    await whenSeen();
    await oneAtATime(signal, async () => {
      const decoded = await step('decode', decoder, decoder.api.decode());
      stop(decoder);
      let mesh: DecodedMesh = decoded.mesh;
      report.dracoBits = mesh.dracoBits;
      report.dracoHeapBytes = decoded.dracoHeapBytes;
      tell();
      // Starting up while the stand-in is made; stopped with the rest where that is the whole mesh.
      const builder = start(workers.build);

      if (!standInFromCache) {
        const worker = standInWorker ?? start(workers.standIn);
        const made = await step(
          'stand-in',
          worker,
          worker.api.make(Comlink.transfer(mesh, meshBuffers(mesh)), triangles)
        );
        stop(worker);
        mesh = made.mesh;
        showMade(made);
        if (made.standIn.errorUm === 0) {
          callbacks.onFull(made.standIn, snapshot());
          return;
        }
      }

      const built = await step(
        'full',
        builder,
        builder.api.build(Comlink.transfer(mesh, meshBuffers(mesh)))
      );
      stop(builder);
      report.fullFrom = 'build';
      report.timings.push(...built.timings);
      tell();
      callbacks.onFull(built.mesh, snapshot());
    });
    return { kind: LoadOutcomeKind.Loaded };
  } finally {
    finished = true;
    signal.removeEventListener('abort', onAbort);
    for (const worker of live) stop(worker);
  }
}

export interface FullMeshKeeper {
  /** A chunk of the full mesh, uploaded: its arrays go to the cache's worker, and are gone from here. */
  keep(chunk: PackedChunk, index: number): void;
  /** Keep no more: the worker is terminated, with what it has. */
  stop(): void;
}

/**
 * Keep the full mesh in its cache for the next visit, from its chunks as they go up to the GPU: each is handed to a
 * worker as it goes, which encodes it, and once the last is in, stores them all and is terminated.
 */
export function keepFullMesh(
  downloadUrl: string,
  mesh: PackedMesh,
  workers: Workers = browserWorkers
): FullMeshKeeper {
  const { chunks, ...rest } = mesh;
  const total = chunks.length;
  const worker = workers.fullCache();
  let kept = 0;
  let stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    worker.terminate();
  };
  worker.died.catch(stop);
  return {
    keep(chunk, index) {
      if (stopped) return;
      const buffers = chunkArrays(chunk).map((a) => a.buffer as ArrayBuffer);
      worker.api.add(index, Comlink.transfer(chunk, buffers)).catch(stop);
      if (++kept === total)
        worker.api
          .store(downloadUrl, rest)
          .catch(() => false)
          .finally(stop);
    },
    stop,
  };
}

/** Run `work` holding the decode lock, where the browser has Web Locks; giving up the wait if the load is aborted. */
async function oneAtATime<T>(signal: AbortSignal, work: () => Promise<T>): Promise<T> {
  if (typeof navigator === 'undefined' || !navigator.locks) return work();
  return navigator.locks.request(DECODE_LOCK, { signal }, work);
}
