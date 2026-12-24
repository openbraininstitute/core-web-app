'use client';

import { useQueryClient } from '@tanstack/react-query';
import { type RefObject, useEffect, useMemo, useRef, useState } from 'react';

import { useAppNotification } from '@/components/notification';
import { BRAIN_REGION_DOES_NOT_EXIST } from '@/constants/errors';
import { ATLAS_3D_VIEWER_ERROR_MESSAGE_KEY } from '@/features/brain-atlas-viewer/brain-atlas-viewer-gltf/constants';
import { RegionMeshNotAvailableError } from '@/features/brain-atlas-viewer/brain-atlas-viewer-gltf/services/errors';
import {
  ATLAS_PRESENTATIONS,
  DEFAULT_PRESENTATION,
  DetailLevel,
  PART_BUDGET,
} from '@/features/brain-atlas-viewer/constants';
import { BrainView, type IBrainViewOptions } from '@/features/brain-atlas-viewer/engine/brain-view';
import { findRegion, toRegionNode } from '@/features/brain-atlas-viewer/helpers';
import { useBrainPack, useStoredBrain } from '@/features/brain-atlas-viewer/hooks/use-brain-pack';
import { toStoredTree } from '@/features/brain-atlas-viewer/load/pack-file';
import { showBrain } from '@/features/brain-atlas-viewer/load/show-brain';
import { createBrainSource } from '@/features/brain-atlas-viewer/load/source';
import { atlasFilesOf } from '@/features/brain-atlas-viewer/stored-brains';
import { useHierarchyRuntimeMetadataQuery } from '@/features/brain-region-hierarchy/hooks/use-brain-region-species';
import { useAccessToken } from '@/hooks/useAccessToken';
import { logError } from '@/utils/logger';

import type { IBrainRegionHierarchy } from '@/api/entitycore/types/entities/brain-region';
import type {
  IAppearance,
  IHoveredPart,
  IStoredBrain,
  IWorldView,
  TBrainAngle,
  TDetailLevel,
} from '@/features/brain-atlas-viewer/types';

const DEFAULT_BACKGROUND = '#002766';

function createView(container: HTMLElement, options: IBrainViewOptions): BrainView | null {
  try {
    return new BrainView(container, options);
  } catch (error) {
    logError('Unable to start the 3D brain:', error);
    return null;
  }
}

export interface IUseBrainViewOptions {
  containerRef: RefObject<HTMLDivElement | null>;
  atlasId?: string;
  stored?: IStoredBrain | null;
  root: IBrainRegionHierarchy | null;
  regionId?: string;
  detail: TDetailLevel;
  background?: string;
  zoom?: number;
  appearance?: IAppearance;
  world?: IWorldView | null;
  onPick?: (regionId: string) => void;
  onLoading?: (loading: boolean) => void;
}

export function useBrainView({
  containerRef,
  atlasId,
  stored = null,
  root,
  regionId,
  detail,
  background = DEFAULT_BACKGROUND,
  zoom = 1,
  appearance,
  world = null,
  onPick,
  onLoading,
}: IUseBrainViewOptions) {
  const queryClient = useQueryClient();
  const accessToken = useAccessToken();
  const notifier = useAppNotification();
  const { runtimeHierarchies, loading } = useHierarchyRuntimeMetadataQuery();
  const brain = useStoredBrain(stored);
  const files = stored ? null : atlasFilesOf(atlasId);
  const { pack, isSettled } = useBrainPack(files?.[detail] ?? null);
  const taxonomyId = runtimeHierarchies.find((one) => one.atlasId === atlasId)?.species.taxonomyId;
  const presentation =
    stored?.presentation ?? ATLAS_PRESENTATIONS[taxonomyId ?? ''] ?? DEFAULT_PRESENTATION;
  const isReady = !loading && (!!atlasId || !!stored);
  const interactive = !!onPick;

  const [view, setView] = useState<BrainView | null>(null);
  const [hovered, setHovered] = useState<IHoveredPart | null>(null);
  const [arrivedAt, setArrivedAt] = useState<string>();
  const [isCameraMoved, setIsCameraMoved] = useState(false);
  const [isSpinning, setSpinning] = useState(false);

  const latest = useRef({ onPick, onLoading, notifier });
  useEffect(() => {
    latest.current = { onPick, onLoading, notifier };
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !isReady) return;
    const created = createView(container, {
      presentation,
      background,
      zoom,
      interactive,
      onHover: setHovered,
      onPick: ({ id }) => latest.current.onPick?.(id),
      onCameraMove: () => setIsCameraMoved(true),
    });
    if (!created) {
      if (detail === DetailLevel.Full) latest.current.onLoading?.(false);
      return;
    }
    setView(created);
    return () => {
      created.dispose();
      setView(null);
      setHovered(null);
      setIsCameraMoved(false);
    };
  }, [containerRef, isReady, presentation, background, zoom, interactive, detail]);

  useEffect(() => {
    if (appearance) view?.setAppearance(appearance);
  }, [view, appearance]);

  useEffect(() => {
    view?.setWorld(world);
  }, [view, world]);

  useEffect(() => {
    view?.setSpin(isSpinning);
  }, [view, isSpinning]);

  const tree = useMemo(
    () => root && (brain ? toStoredTree(root, brain) : toRegionNode(root)),
    [root, brain]
  );
  const rootId = root?.id;
  const cellFiles = files?.cells;
  const id = stored?.file ?? atlasId;
  const source = useMemo(() => {
    if (!id || !rootId || !isSettled) return null;
    if (stored ? !brain : !accessToken) return null;
    return createBrainSource({
      id,
      rootId,
      atlasId: stored ? undefined : atlasId,
      pack: brain ?? pack,
      cellFiles,
      presentation,
      accessToken: accessToken ?? '',
      queryClient,
      withCells: detail === DetailLevel.Full,
    });
  }, [
    id,
    rootId,
    isSettled,
    stored,
    brain,
    pack,
    cellFiles,
    atlasId,
    accessToken,
    presentation,
    queryClient,
    detail,
  ]);

  useEffect(() => {
    if (!view || !tree || !source) return;
    const controller = new AbortController();
    const warn = (message: string) =>
      latest.current.notifier.warning({
        message,
        key: ATLAS_3D_VIEWER_ERROR_MESSAGE_KEY,
        duration: 2,
      });
    if (!view.hasShell) latest.current.onLoading?.(true);
    void showBrain(view, source, {
      root: tree,
      region: (regionId && findRegion(tree, regionId)) || tree,
      budget: PART_BUDGET[detail],
      signal: controller.signal,
      onShown: () => latest.current.onLoading?.(false),
      onArrived: () => setArrivedAt(regionId),
      onMeshError: (part, error) => {
        logError(`Unable to load the mesh of region "${part.name}":`, error);
        if (error instanceof RegionMeshNotAvailableError) return;
        warn(`An error occurred while attempting to visualize "${part.name}".`);
      },
      onCellsError: (region, error) => {
        logError(`Unable to load the cells of region "${region.name}":`, error);
        if (error instanceof Error && error.message === BRAIN_REGION_DOES_NOT_EXIST) return;
        warn('Unable to load the cells of this region.');
      },
    }).catch((error: unknown) => {
      if (controller.signal.aborted) return;
      logError('Unable to show the 3D brain:', error);
      latest.current.onLoading?.(false);
    });
    return () => controller.abort();
  }, [view, tree, source, regionId, detail]);

  return {
    view,
    hovered,
    isTravelling: !!view && arrivedAt !== regionId,
    isCameraMoved,
    actions: {
      recenter: () => {
        view?.resetCamera();
        setIsCameraMoved(false);
        setSpinning(false);
      },
      lookFrom: (angle: TBrainAngle) => {
        view?.lookFrom(angle);
        setSpinning(false);
      },
      capture: () => view?.capture(),
      isSpinning,
      setSpinning,
    },
  };
}
