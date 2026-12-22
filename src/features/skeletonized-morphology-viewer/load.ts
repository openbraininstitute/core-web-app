import { keepWorker, wrapWorker } from '@/features/viewer-3d/load/worker-handle';

import type { TPackRequest, TSpinyMorphology } from './types';
import type { TMorphologyApi } from './worker/morphology-api';

const morphologyWorker = () =>
  wrapWorker<TMorphologyApi>(
    new Worker(new URL('./worker/morphology.worker.ts', import.meta.url), { type: 'module' })
  );

/** The pack's morphology part, read and measured in a worker of its own, terminated after. */
export async function loadSpinyMorphology(
  request: TPackRequest,
  signal: AbortSignal
): Promise<TSpinyMorphology> {
  const worker = keepWorker(morphologyWorker, signal);
  try {
    return await worker.call((api) => api.open(request));
  } finally {
    worker.terminate();
  }
}
