'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { getEmCellMesh } from '@/api/entitycore/queries/experimental/em-cell-mesh';
import { EntityTypeDict } from '@/api/entitycore/types/entity-type';
import {
  buildSpinyMorphologyPackRequest,
  requestSpinyMorphologyPack,
  type TSpinyMorphologyPackStatus,
} from '@/api/small-scale-simulator/cell-morphology/spiny-morphology-pack';
import { MorphologyPackState } from '@/api/small-scale-simulator/circuit/morphology-pack';
import { meshAsset } from '@/features/entities/em-cell-mesh/viewer/mesh-asset';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { keyBuilder } from '@/ui/use-query-keys/data';
import { keyBuilderSkeletonizedMorphology } from '@/ui/use-query-keys/skeletonized-morphology';

import { DEFAULT_PALETTES, withColour } from './helpers';
import { loadSpinyMorphology } from './load';

import type { TPaletteControl, TSpinyMorphology } from './types';

const POLL_MS = 10_000;
const FAILED: TSpinyMorphologyPackStatus = { state: MorphologyPackState.Failed };

/**
 * The morphology's spiny morphology pack as Bluenaas has it, its build queued the first time it is asked for, and
 * asked again every 10 s while it builds: `undefined` until Bluenaas answers.
 */
export function useSpinyPackStatus(morphologyId: string): TSpinyMorphologyPackStatus | undefined {
  const ctx = useWorkspace();
  const { data, isError } = useQuery({
    queryKey: keyBuilderSkeletonizedMorphology.packStatus({
      morphologyId,
      virtualLabId: ctx.virtualLabId,
      projectId: ctx.projectId,
    }),
    queryFn: ({ signal }) => requestSpinyMorphologyPack({ ctx, morphologyId, signal }),
    enabled: !!ctx.virtualLabId && !!ctx.projectId,
    gcTime: 0,
    staleTime: 5_000,
    refetchOnWindowFocus: false,
    retry: 1,
    refetchInterval: (query) =>
      query.state.data?.state === MorphologyPackState.Building ? POLL_MS : false,
  });
  // A poll that fails while the pack builds keeps the last answer: the next poll may well succeed.
  if (isError && !data) return FAILED;
  return data;
}

/** The pack's morphology part, read and measured, once the pack is ready. */
export function useSpinyMorphology(
  morphologyId: string,
  status: TSpinyMorphologyPackStatus | undefined
) {
  const ctx = useWorkspace();
  const ready = status?.state === MorphologyPackState.Ready ? status : null;
  return useQuery<TSpinyMorphology>({
    queryKey: keyBuilderSkeletonizedMorphology.morphology({
      morphologyId,
      virtualLabId: ctx.virtualLabId,
      projectId: ctx.projectId,
      sha256: ready?.sha256 ?? '',
    }),
    queryFn: async ({ signal }) => {
      if (!ready) throw new Error('the spiny morphology pack is not ready');
      const { url, headers } = await buildSpinyMorphologyPackRequest({
        ctx,
        morphologyId,
        sha256: ready.sha256,
      });
      return loadSpinyMorphology(
        { url, headers, sha256: ready.sha256, parts: ready.parts },
        signal
      );
    },
    enabled: ready !== null,
    staleTime: Number.POSITIVE_INFINITY,
    refetchOnWindowFocus: false,
    retry: 1,
  });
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
    mesh: data && asset ? { id: data.id, name: data.name, asset } : null,
    missing: meshId === null || isError || (data !== undefined && asset === null),
  };
}

/** The colours on the background in use, and those picked over the defaults while the result is open. */
export function usePalette(dark: boolean): TPaletteControl {
  const [palettes, setPalettes] = useState(DEFAULT_PALETTES);
  return {
    palette: palettes[dark ? 'dark' : 'light'],
    picked: palettes !== DEFAULT_PALETTES,
    setColour: (painted, colour) => setPalettes((p) => withColour(p, dark, painted, colour)),
    reset: () => setPalettes(DEFAULT_PALETTES),
  };
}
