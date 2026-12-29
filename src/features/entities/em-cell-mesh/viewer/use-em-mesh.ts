'use client';

import { useEffect, useRef, useState } from 'react';

import { buildAssetDownloadRequest } from '@/api/entitycore/queries/assets';
import { EntityTypeDict } from '@/api/entitycore/types';
import { MAX_PIXEL_RATIO } from '@/features/viewer-3d/engine/scene-view';
import { errorMessage } from '@/utils/error';
import { logError } from '@/utils/logger';

import { type Budget, deviceOf } from './engine/budget';
import {
  keepFullMesh,
  LoadOutcomeKind,
  type LoadReport,
  loadEmMesh,
  type Stage,
} from './engine/load';
import { readStandIn } from './engine/stand-in-cache';
import { clearLoading, markLoading, stoppedLoading } from './load-mark';

import type { IAsset } from '@/api/entitycore/types/shared/global';
import type { WorkspaceContext } from '@/types/common';
import type { DownloadRequest } from './engine/download';
import type { Grid, IEmMeshTarget, PackedMesh } from './engine/types';

export interface EmMeshSource {
  entityId: string;
  asset: Pick<IAsset, 'id' | 'size'>;
  ctx: WorkspaceContext | null;
}

/** What the Debug menu says of a mesh loaded. */
export interface MeshSummary {
  triangles: number;
  vertices: number;
  distinctVertices: number;
  chunks: number;
  grid: Grid;
  /** The stand-in's, µm. */
  errorUm?: number;
}

function summary(mesh: PackedMesh & { errorUm?: number }): MeshSummary {
  const { triangles, vertices, distinctVertices, grid, errorUm } = mesh;
  return { triangles, vertices, distinctVertices, grid, errorUm, chunks: mesh.chunks.length };
}

/** The GPU context: drawing, taken with the mesh, or not given back for a while. */
export const GpuContext = { Drawn: 'drawn', Lost: 'lost', Gone: 'gone' } as const;
export type TGpuContext = (typeof GpuContext)[keyof typeof GpuContext];

export interface EmMeshState {
  /** Bytes of the GLB received, of all of them. */
  received: number;
  total: number;
  /** The full mesh can be drawn, or the stand-in is the whole mesh. */
  fullReady: boolean;
  /** Why the mesh was not loaded: too large for the browser, or for this device until "Load anyway". */
  refused: Budget | null;
  /** Why loading failed; after the stand-in, the stand-in stays. */
  error: string | null;
  /** The step at which loading this mesh stopped the page last time, which it isn't loaded again until asked. */
  stopped: Stage | null;
  /** After a second lost context the full mesh is not loaded again until asked. */
  fullDropped: boolean;
  report: LoadReport | null;
  /** When the stand-in showed, the full mesh arrived and it could be drawn, ms after the load started. */
  times: { standIn: number | null; full: number | null; ready: number | null };
  /** Where the GLB is downloaded from, for a link to it. */
  request: DownloadRequest | null;
  meshes: { standIn: MeshSummary | null; full: MeshSummary | null };
}

const INITIAL: EmMeshState = {
  received: 0,
  total: 0,
  fullReady: false,
  refused: null,
  error: null,
  stopped: null,
  fullDropped: false,
  report: null,
  times: { standIn: null, full: null, ready: null },
  request: null,
  meshes: { standIn: null, full: null },
};

/** How long the GPU may take to give the context back before the view says to reload, ms. */
const RESTORE_WAIT_MS = 5000;

/** Run `run` now if the page is on show, else once it is; or not, if the returned function is called first. */
function whenVisible(run: () => void): () => void {
  if (!document.hidden) {
    run();
    return () => {};
  }
  const onChange = () => {
    if (document.hidden) return;
    document.removeEventListener('visibilitychange', onChange);
    run();
  };
  document.addEventListener('visibilitychange', onChange);
  return () => document.removeEventListener('visibilitychange', onChange);
}

/** Whether the viewer has its GPU context; `gone` once the GPU has kept it for a while. */
export function useGpuContext(viewer: Pick<IEmMeshTarget, 'onContextChange'> | null): TGpuContext {
  const [context, setContext] = useState<TGpuContext>(GpuContext.Drawn);
  useEffect(() => {
    if (!viewer) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const off = viewer.onContextChange((lost) => {
      clearTimeout(timer);
      setContext(lost ? GpuContext.Lost : GpuContext.Drawn);
      if (lost) timer = setTimeout(() => setContext(GpuContext.Gone), RESTORE_WAIT_MS);
    });
    return () => {
      off();
      clearTimeout(timer);
    };
  }, [viewer]);
  return context;
}

/** The device pixels of the screen, which the view takes fullscreen. */
function fullscreenPixels(): number {
  const ratio = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO);
  return window.screen.width * window.screen.height * ratio ** 2;
}

/**
 * Loads the mesh into the viewer: the stand-in of at most `standInTriangles` as soon as there is one, then the full
 * mesh. Another mesh, another stand-in, or the viewer going, aborts the load.
 *
 * A context lost with the full mesh loads it again, keeping the stand-in, once the page is on show; a second time for
 * the same mesh, only when asked. A load that stopped the page last time (`load-mark.ts`) is not tried again until
 * asked, the cached stand-in shown meanwhile. Another stand-in size asks for neither: it shows that size's cached
 * stand-in, if there is one.
 */
export function useEmMesh(
  viewer: IEmMeshTarget | null,
  source: EmMeshSource,
  standInTriangles: number,
  /** Take only meshes that know their centre, as a view that places the mesh among other content needs. */
  centred = false
) {
  const [state, setState] = useState(INITIAL);
  const context = useGpuContext(viewer);
  /** The mesh the user chose to load over the budget. */
  const [loadAnywayKey, setLoadAnywayKey] = useState<string | null>(null);
  /** Loads again of the same mesh: after a lost context, or when asked to try again. */
  const [rebuilds, setRebuilds] = useState(0);
  const key = `${source.entityId}/${source.asset.id}`;
  const ignoreBudget = loadAnywayKey === key;
  /** The mesh the viewer has, which a rebuild keeps the stand-in of. */
  const shown = useRef<string | null>(null);
  /** The mesh loaded again once already after a lost context. */
  const rebuilt = useRef<string | null>(null);
  /** `fullDropped` as rendered, for the load to read without loading again as it changes. */
  const dropped = useRef(state.fullDropped);
  dropped.current = state.fullDropped;
  const sourceRef = useRef(source);
  sourceRef.current = source;

  useEffect(() => {
    if (!viewer) return;
    let cancel = () => {};
    const off = viewer.onRebuildNeeded(() => {
      cancel();
      if (rebuilt.current === shown.current) {
        setState((s) => ({ ...s, fullDropped: true }));
        return;
      }
      rebuilt.current = shown.current;
      cancel = whenVisible(() => setRebuilds((n) => n + 1));
    });
    return () => {
      off();
      cancel();
    };
  }, [viewer]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a rebuild is asked for by its count
  useEffect(() => {
    const src = sourceRef.current;
    if (!viewer) return;
    const again = shown.current === key;
    shown.current = key;
    // Another stand-in size doesn't ask for the full detail let go of: only that size's cached stand-in is shown.
    const held = again && dropped.current;
    if (!again) {
      viewer.clear();
      setState({ ...INITIAL, total: src.asset.size });
    } else if (!held) setState((s) => ({ ...s, refused: null, error: null, fullReady: false }));
    const controller = new AbortController();
    const { signal } = controller;
    const assetId = src.asset.id;
    // Only a mark this load set: one left by a load that stopped the page stays until it is tried again.
    let marked = false;
    const unmark = () => {
      if (marked) clearLoading(assetId);
    };
    window.addEventListener('pagehide', unmark);
    const t0 = performance.now();
    const since = () => performance.now() - t0;
    const patch = (p: (s: EmMeshState) => Partial<EmMeshState>) => {
      if (!signal.aborted) setState((s) => ({ ...s, ...p(s) }));
    };

    (async () => {
      const request = {
        ...(await buildAssetDownloadRequest({
          ctx: src.ctx,
          entityType: EntityTypeDict.EMCellMesh,
          entityId: src.entityId,
          id: src.asset.id,
        })),
        size: src.asset.size,
      };
      if (signal.aborted) return;
      patch(() => ({ request }));
      const stopped = await stoppedLoading(assetId);
      if (signal.aborted) return;
      if (stopped || held) {
        if (stopped) patch(() => ({ stopped }));
        const standIn = await readStandIn(request.url, standInTriangles);
        if (!standIn || signal.aborted) return;
        viewer.setStandIn(standIn);
        patch((s) => ({ meshes: { ...s.meshes, standIn: summary(standIn) } }));
        return;
      }
      const outcome = await loadEmMesh(
        {
          request,
          device: deviceOf(navigator, fullscreenPixels()),
          ignoreBudget,
          seen: viewer.seen(),
          signal,
          standInTriangles,
          centred,
        },
        {
          onStage: (stage) => {
            if (stage === 'download' || signal.aborted) return;
            marked = true;
            markLoading(assetId, stage);
          },
          onProgress: (received, total) => patch(() => ({ received, total })),
          onReport: (report) => patch(() => ({ report })),
          onStandIn: (standIn, report) => {
            if (signal.aborted) return;
            viewer.setStandIn(standIn);
            patch((s) => ({
              report,
              times: { ...s.times, standIn: since() },
              meshes: { ...s.meshes, standIn: summary(standIn) },
            }));
          },
          onFull: (mesh, report) => {
            if (signal.aborted) return;
            // Kept for the next visit as it goes up, unless it came from its cache.
            const keeper = report.fullFrom === 'build' ? keepFullMesh(request.url, mesh) : null;
            if (keeper) signal.addEventListener('abort', keeper.stop, { once: true });
            viewer.setFull(mesh, {
              keep: keeper?.keep,
              dropped: keeper?.stop,
              ready: () => {
                if (signal.aborted) return;
                clearLoading(assetId);
                patch((s) => ({ fullReady: true, times: { ...s.times, ready: since() } }));
              },
            });
            patch((s) => ({
              report,
              times: { ...s.times, full: since() },
              meshes: { ...s.meshes, full: summary(mesh) },
            }));
          },
        }
      );
      if (outcome.kind === LoadOutcomeKind.Refused) patch(() => ({ refused: outcome.budget }));
    })().catch((e: unknown) => {
      if (signal.aborted) return;
      unmark();
      logError('Could not load the EM cell mesh', e);
      patch(() => ({ error: errorMessage(e) }));
    });
    return () => {
      controller.abort();
      window.removeEventListener('pagehide', unmark);
      // Stopped by the page, for another mesh or as the card goes: not by the browser.
      unmark();
    };
  }, [viewer, key, ignoreBudget, rebuilds, standInTriangles, centred]);

  const loadAnyway = () => setLoadAnywayKey(key);
  /** Load the mesh again: after it stopped the page last time, or after its full detail was let go of. */
  const loadAgain = () => {
    // Tried again: the mark that held it back goes, and the load sets its own.
    clearLoading(source.asset.id);
    setState((s) => ({ ...s, stopped: null, fullDropped: false }));
    setRebuilds((n) => n + 1);
  };
  return { ...state, context, loadAnyway, loadAgain };
}

export type EmMeshLoad = ReturnType<typeof useEmMesh>;
