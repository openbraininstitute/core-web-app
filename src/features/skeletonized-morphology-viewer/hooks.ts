'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';

import { getEmCellMesh } from '@/api/entitycore/queries/experimental/em-cell-mesh';
import { EntityTypeDict } from '@/api/entitycore/types/entity-type';
import { isForbiddenOrNotFound } from '@/api/error';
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
import { isPackBuildRunning } from './pack-note';

import type { TPaletteControl, TSpinyMorphology } from './types';

const POLL_MS = 2_000;
const ASK_AGAIN_MS = 5_000;
const TICK_MS = 500;
const FAILED: TSpinyMorphologyPackStatus = { state: MorphologyPackState.Failed };

const buildStarts = new Map<string, number>();
const buildStartListeners = new Set<() => void>();

function noteBuild(morphologyId: string, status: TSpinyMorphologyPackStatus) {
  const running = isPackBuildRunning(status);
  if (running === buildStarts.has(morphologyId)) return;
  if (running) buildStarts.set(morphologyId, Date.now());
  else buildStarts.delete(morphologyId);
  for (const listener of buildStartListeners) listener();
}

function subscribeBuildStarts(listener: () => void) {
  buildStartListeners.add(listener);
  return () => {
    buildStartListeners.delete(listener);
  };
}

/**
 * The morphology's spiny morphology pack as Bluenaas has it, its build queued the first time it is asked for, and
 * asked again every 2 s while it builds, and every 5 s where the request itself fails: `undefined` until Bluenaas
 * answers.
 */
export function useSpinyPackStatus(morphologyId: string): TSpinyMorphologyPackStatus | undefined {
  const ctx = useWorkspace();
  const { data, errorUpdateCount } = useQuery({
    queryKey: keyBuilderSkeletonizedMorphology.packStatus({
      morphologyId,
      virtualLabId: ctx.virtualLabId,
      projectId: ctx.projectId,
    }),
    queryFn: async ({ signal }) => {
      const status = await requestSpinyMorphologyPack({ ctx, morphologyId, signal });
      noteBuild(morphologyId, status);
      return status;
    },
    enabled: !!ctx.virtualLabId && !!ctx.projectId,
    gcTime: 0,
    staleTime: 5_000,
    refetchOnWindowFocus: false,
    retry: 1,
    refetchInterval: ({ state }) => {
      if (state.data) return state.data.state === MorphologyPackState.Building && POLL_MS;
      return state.errorUpdateCount > 0 && !isForbiddenOrNotFound(state.error) && ASK_AGAIN_MS;
    },
  });
  // The error itself is cleared by each new request: its count keeps the note up until an answer comes.
  if (!data && errorUpdateCount > 0) return FAILED;
  return data;
}

/** Asks for the pack's status again: a pack built again since has another digest, and its old one is not served. */
export function useRefreshPackStatus(morphologyId: string): () => void {
  const { virtualLabId, projectId } = useWorkspace();
  const queryClient = useQueryClient();
  return useCallback(() => {
    void queryClient.invalidateQueries({
      queryKey: keyBuilderSkeletonizedMorphology.packStatus({
        morphologyId,
        virtualLabId,
        projectId,
      }),
    });
  }, [queryClient, morphologyId, virtualLabId, projectId]);
}

/** Seconds since this tab first saw the morphology's pack build running, every half second; null while it isn't. */
export function usePackBuildSeconds(morphologyId: string): number | null {
  const start = useSyncExternalStore(
    subscribeBuildStarts,
    () => buildStarts.get(morphologyId) ?? null,
    () => null
  );
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (start === null) return;
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, [start]);
  return start === null ? null : Math.max(0, (now - start) / 1000);
}

/** The pack's morphology part, read and measured, once the pack is ready. */
export function useSpinyMorphology(
  morphologyId: string,
  status: TSpinyMorphologyPackStatus | undefined
) {
  const ctx = useWorkspace();
  const refreshStatus = useRefreshPackStatus(morphologyId);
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
      try {
        return await loadSpinyMorphology(
          { url, headers, sha256: ready.sha256, parts: ready.parts },
          signal
        );
      } catch (e) {
        if (!signal.aborted) refreshStatus();
        throw e;
      }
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
