'use client';

import { useEffect, useState } from 'react';

import { buildSpinyMorphologyPackRequest } from '@/api/small-scale-simulator/cell-morphology/spiny-morphology-pack';
import { keepWorker, wrapWorker } from '@/features/viewer-3d/load/worker-handle';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { logError } from '@/utils/logger';

import { buildTube } from './engine/tube';
import { LoadState, viewOrigin } from './helpers';
import { useRefreshPackStatus } from './hooks';

import type { SpinyMorphologyViewer } from './engine/spiny-viewer';
import type { TPackRequest, TReadyPack, TSpinyMorphology, TViewApi, TViewLoad } from './types';

const viewWorker = () =>
  wrapWorker<TViewApi>(
    new Worker(new URL('./worker/view.worker.ts', import.meta.url), { type: 'module' })
  );

const STARTED: TViewLoad = {
  view: LoadState.Loading,
  tube: LoadState.Loading,
};

/** Loads the morphology, the pack's view part, the tube and, on demand, full spines into the viewer. */
export function useSpinyViewLoad(
  viewer: SpinyMorphologyViewer | null,
  morphologyId: string,
  morphology: TSpinyMorphology,
  pack: TReadyPack
): TViewLoad {
  const ctx = useWorkspace();
  const refreshStatus = useRefreshPackStatus(morphologyId);
  const { sha256, parts } = pack;
  const run = [viewer, morphology, morphologyId, sha256] as const;
  const [loaded, setLoaded] = useState({ run, load: STARTED });

  // biome-ignore lint/correctness/useExhaustiveDependencies: the parts and the workspace go with the digest
  useEffect(() => {
    if (!viewer) return;
    const controller = new AbortController();
    const { signal } = controller;
    const patch = (p: Partial<TViewLoad>) => {
      if (signal.aborted) return;
      setLoaded((s) => ({ run, load: { ...(s.run === run ? s.load : STARTED), ...p } }));
    };
    const origin = viewOrigin(morphology.points);
    viewer.setMorphology(morphology, origin);
    const worker = keepWorker(viewWorker, signal);
    const request = async (): Promise<TPackRequest> => ({
      ...(await buildSpinyMorphologyPackRequest({ ctx, morphologyId, sha256 })),
      sha256,
      parts,
    });
    const { index, base, table } = morphology;

    (async () => {
      const first = await request();
      const view = await worker.call((api) => api.open(first, { index, base, table, origin }));
      if (signal.aborted) return;
      viewer.setView(view);
      viewer.setFullSource(async (spines) => {
        const next = await request();
        return worker.call((api) => api.full(next, spines));
      });
      patch({ view: LoadState.Ready });
    })().catch((e: unknown) => {
      if (signal.aborted) return;
      logError('Could not read the spines of the spiny morphology pack', e);
      patch({ view: LoadState.Failed });
      refreshStatus();
    });

    (async () => {
      const mesh = await buildTube(morphology, origin, signal);
      const shift = mesh.center.map((c, k) => c + origin[k]) as [number, number, number];
      const rows = await worker.call((api) =>
        api.sections(
          mesh.positions,
          mesh.vertexTypes,
          shift,
          morphology.points,
          morphology.structure
        )
      );
      if (signal.aborted) return;
      viewer.setTube(mesh, rows);
      patch({ tube: LoadState.Ready });
    })().catch((e: unknown) => {
      if (signal.aborted) return;
      logError('Could not build the tube mesh of the spiny morphology', e);
      patch({ tube: LoadState.Failed });
    });

    return () => controller.abort();
  }, [viewer, morphology, morphologyId, sha256]);

  return loaded.run.every((v, k) => v === run[k]) ? loaded.load : STARTED;
}
