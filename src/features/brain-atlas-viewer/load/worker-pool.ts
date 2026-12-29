import { type KeptWorker, keepWorker, wrapWorker } from '@/features/viewer-3d/load/worker-handle';

import type { Remote } from 'comlink';
import type { TBrainApi } from '@/features/brain-atlas-viewer/load/brain-api';

const MOST_WORKERS = 3;
const IDLE_MS = 15_000;

interface IPooledWorker {
  worker: KeptWorker<TBrainApi>;
  jobs: number;
}

const pool: IPooledWorker[] = [];
let idle: ReturnType<typeof setTimeout> | undefined;

function startWorker(): IPooledWorker {
  const handle = wrapWorker<TBrainApi>(
    new Worker(new URL('./brain.worker.ts', import.meta.url), { type: 'module' })
  );
  const started = { worker: keepWorker(() => handle, new AbortController().signal), jobs: 0 };
  handle.died.catch(() => drop(started));
  pool.push(started);
  return started;
}

function leastBusy(): IPooledWorker {
  const free = pool.find(({ jobs }) => jobs === 0);
  if (free) return free;
  if (pool.length < Math.min(MOST_WORKERS, Math.max(1, navigator.hardwareConcurrency - 1))) {
    return startWorker();
  }
  return pool.reduce((least, one) => (one.jobs < least.jobs ? one : least));
}

function drop(pooled: IPooledWorker) {
  const at = pool.indexOf(pooled);
  if (at >= 0) pool.splice(at, 1);
  pooled.worker.terminate();
}

export async function inBrainWorker<T>(call: (api: Remote<TBrainApi>) => Promise<T>): Promise<T> {
  clearTimeout(idle);
  const pooled = leastBusy();
  pooled.jobs += 1;
  try {
    return await pooled.worker.call(call);
  } finally {
    pooled.jobs -= 1;
    if (pool.every(({ jobs }) => jobs === 0)) {
      idle = setTimeout(() => {
        for (const one of [...pool]) drop(one);
      }, IDLE_MS);
    }
  }
}
