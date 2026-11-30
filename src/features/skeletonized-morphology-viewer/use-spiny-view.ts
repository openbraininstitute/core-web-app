'use client';

import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { getEmCellMesh } from '@/api/entitycore/queries/experimental/em-cell-mesh';
import { EntityTypeDict } from '@/api/entitycore/types/entity-type';
import { buildSpinyMorphologyPackRequest } from '@/api/small-scale-simulator/cell-morphology/spiny-morphology-pack';
import { meshAsset } from '@/features/entities/em-cell-mesh/viewer/mesh-asset';
import { keepWorker, wrapWorker } from '@/features/viewer-3d/load/worker-handle';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { keyBuilder } from '@/ui/use-query-keys/data';
import { logError } from '@/utils/logger';

import { buildTube } from './engine/tube';
import { LoadState, viewOrigin } from './helpers';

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
  const [state, setState] = useState(STARTED);
  const { sha256, parts } = pack;

  // biome-ignore lint/correctness/useExhaustiveDependencies: the parts and the workspace go with the digest
  useEffect(() => {
    if (!viewer) return;
    const controller = new AbortController();
    const { signal } = controller;
    const patch = (p: Partial<TViewLoad>) => {
      if (!signal.aborted) setState((s) => ({ ...s, ...p }));
    };
    setState(STARTED);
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

  return state;
}

/** The EM mesh the morphology was skeletonized from, and its GLB; null while it loads, or where it has none. */
export function useInputMesh(meshId: string | null) {
  const ctx = useWorkspace();
  const { data, isError } = useQuery({
    queryKey: keyBuilder.entity({
      id: meshId ?? '',
      context: ctx,
      type: EntityTypeDict.EMCellMesh,
    }),
    queryFn: () => getEmCellMesh({ id: meshId as string, context: ctx }),
    enabled: meshId !== null,
    staleTime: Number.POSITIVE_INFINITY,
    retry: 1,
  });
  const asset = data ? meshAsset(data.assets) : null;
  return {
    mesh: data && asset ? { id: data.id, asset } : null,
    missing: meshId === null || isError || (data !== undefined && asset === null),
  };
}
