import { CameraFilled } from '@ant-design/icons';
import { useAtomValue, useSetAtom } from 'jotai';
import { useEffect, useMemo, useRef, useState } from 'react';

import { pointedRegionAtom, regionUnderMouseAtom } from '@/features/brain-atlas-viewer/atoms';
import { BackgroundMenu } from '@/features/brain-atlas-viewer/components/background-menu';
import { BrainActions } from '@/features/brain-atlas-viewer/components/brain-actions';
import { PartLabel } from '@/features/brain-atlas-viewer/components/part-label';
import { RegionBar } from '@/features/brain-atlas-viewer/components/region-bar';
import { RegionSearch } from '@/features/brain-atlas-viewer/components/region-search';
import { ScaleLegend } from '@/features/brain-atlas-viewer/components/scale-legend';
import { ViewMenu } from '@/features/brain-atlas-viewer/components/view-menu';
import {
  ANATOMY_ONLY,
  DetailLevel,
  WHOLE_BRAIN_COLOR,
} from '@/features/brain-atlas-viewer/constants';
import { formatRegionValue } from '@/features/brain-atlas-viewer/helpers';
import { useAppearance } from '@/features/brain-atlas-viewer/hooks/use-appearance';
import { useBrainLook } from '@/features/brain-atlas-viewer/hooks/use-brain-look';
import { useBrainView } from '@/features/brain-atlas-viewer/hooks/use-brain-view';
import { useRegionValues } from '@/features/brain-atlas-viewer/hooks/use-region-values';
import { useRegionWorld } from '@/features/brain-atlas-viewer/hooks/use-region-world';
import { brainOriginOf } from '@/features/brain-atlas-viewer/stored-brains';
import { useBrainRegionRootHierarchyQuery } from '@/features/brain-region-hierarchy/context';
import { useWorkspaceHierarchyRegistry } from '@/features/brain-region-hierarchy/hooks';
import { useHierarchyRuntimeMetadataQuery } from '@/features/brain-region-hierarchy/hooks/use-brain-region-species';
import { SPECIES_TAXONOMY_IDS } from '@/features/brain-region-hierarchy/types';
import { useRegionForecast } from '@/features/region-world/hooks/use-region-data';
import { WHEEL_ZOOMS } from '@/features/viewer-3d/wheel-zooms';
import { cn } from '@/utils/css-class';

import type { IWorldView } from '@/features/brain-atlas-viewer/types';

import styles from '@/features/brain-atlas-viewer/brain-atlas-viewer-gltf/brain-atlas-viewer-gltf.module.css';

export interface BrainAtlasViewerGltfProps {
  className?: string;
  compact?: boolean;
  covered?: IWorldView['covered'];
  onLoading(loading: boolean): void;
}

const UNCOVERED = { x: 0, y: 0 };

const ATLAS_LABELS: Record<string, string> = {
  [SPECIES_TAXONOMY_IDS.HOMO_SAPIENS]: 'Julich Human Brain Atlas',
  [SPECIES_TAXONOMY_IDS.RATTUS_NORVEGICUS]: 'Waxholm Space Rat Brain Atlas',
};

export function BrainAtlasViewerGltf({
  className,
  compact = false,
  covered = UNCOVERED,
  onLoading,
}: BrainAtlasViewerGltfProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const {
    loading,
    result: { root, options, workspaceHierarchyId },
  } = useBrainRegionRootHierarchyQuery();
  const { runtimeHierarchyById } = useHierarchyRuntimeMetadataQuery();
  const { selectedBrainRegion, changeBrainRegion } = useWorkspaceHierarchyRegistry();
  const hierarchyMeta = runtimeHierarchyById.get(workspaceHierarchyId);
  const origin = loading ? null : brainOriginOf(hierarchyMeta);
  const stored = origin?.stored;
  const atlasLabel = stored?.label ?? ATLAS_LABELS[hierarchyMeta?.species.taxonomyId ?? ''];
  const [storedPart, setStoredPart] = useState<{ file: string; id: string } | null>(null);

  const selectRegion = (regionId: string) => {
    if (stored) {
      setStoredPart({ file: stored.file, id: regionId });
      return;
    }
    const region = options.find(({ value }) => value === regionId)?.data;
    if (region) changeBrainRegion(region);
  };

  const world = useRegionWorld();
  const isWorldOpen = !compact && world.isOpen;
  const [previewId, setPreviewId] = useState<string | null>(null);
  const storedPartId =
    !isWorldOpen && storedPart?.file === stored?.file ? storedPart?.id : undefined;
  const selectedId = stored ? (storedPartId ?? root?.id) : selectedBrainRegion?.id;
  const { toColor } = useBrainLook();
  const { regions, values } = useRegionValues({
    origin,
    root,
    withNeurons: !compact,
  });
  const {
    appearance,
    metrics,
    metric,
    scale,
    shown: metricValues,
  } = useAppearance(values, isWorldOpen);
  const shown = regions.find(({ id }) => id === (previewId ?? selectedId)) ?? regions[0];
  const isWhole = !shown || shown.id === root?.id;

  const pictureName = [hierarchyMeta?.species.name, isWhole ? 'whole brain' : shown.name]
    .filter(Boolean)
    .join(' ');

  const accent = isWhole || stored ? WHOLE_BRAIN_COLOR : shown.color;
  const worldColor = isWorldOpen ? accent : undefined;
  const { x, y } = covered;
  const worldView = useMemo(
    () => (worldColor ? { color: worldColor, covered: { x, y } } : null),
    [worldColor, x, y]
  );

  const pick = (regionId: string) => {
    if (stored && isWorldOpen) return;
    if (stored || isWhole || isWorldOpen) selectRegion(regionId);
    else world.open();
  };

  const hintOf = (regionId: string) => {
    const value = metricValues?.get(regionId);
    if (value !== undefined) return formatRegionValue(metric, value);
    if (stored) return ANATOMY_ONLY;
    return isWhole || isWorldOpen ? undefined : 'Click to explore';
  };

  const pointedId = useAtomValue(pointedRegionAtom);
  const setRegionUnderMouse = useSetAtom(regionUnderMouseAtom);
  const { isUnavailable, hovered, isTravelling, isCameraMoved, actions } = useBrainView({
    containerRef,
    origin,
    root,
    regionId: previewId ?? selectedId,
    detail: DetailLevel.Full,
    appearance,
    world: worldView,
    pointedId: isWorldOpen ? pointedId : null,
    onEnter: compact ? undefined : setRegionUnderMouse,
    onPick: compact ? undefined : pick,
    onLoading,
  });

  useRegionForecast({
    regionId: compact || stored ? undefined : (previewId ?? hovered?.id),
    hierarchyId: workspaceHierarchyId,
  });

  const hasBrain = !!origin;
  useEffect(() => {
    if (!hasBrain) onLoading(false);
  }, [hasBrain, onLoading]);

  const exploreRef = useRef<HTMLButtonElement>(null);
  const wasWorldOpen = useRef(isWorldOpen);
  useEffect(() => {
    if (wasWorldOpen.current && !isWorldOpen) exploreRef.current?.focus({ preventScroll: true });
    wasWorldOpen.current = isWorldOpen;
  }, [isWorldOpen]);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    const preventBrowserPinchZoom = (event: WheelEvent) => {
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
      }
    };

    const preventGestureZoom = (event: Event) => {
      event.preventDefault();
    };

    element.addEventListener('wheel', preventBrowserPinchZoom, {
      passive: false,
    });
    element.addEventListener('gesturestart', preventGestureZoom, {
      passive: false,
    });
    element.addEventListener('gesturechange', preventGestureZoom, {
      passive: false,
    });
    element.addEventListener('gestureend', preventGestureZoom, {
      passive: false,
    });

    return () => {
      element.removeEventListener('wheel', preventBrowserPinchZoom);
      element.removeEventListener('gesturestart', preventGestureZoom);
      element.removeEventListener('gesturechange', preventGestureZoom);
      element.removeEventListener('gestureend', preventGestureZoom);
    };
  }, []);

  if (isUnavailable) throw new Error('This browser cannot draw the 3D brain');

  return (
    <div
      {...{ [WHEEL_ZOOMS]: '' }}
      className={cn(
        className,
        appearance.background.surface,
        styles.brainAtlasViewerGltf,
        compact ? styles.compact : '@container/brain rounded-xl',
        stored && isWorldOpen && '[&_canvas]:cursor-default!'
      )}
    >
      <div ref={containerRef} className="absolute inset-0" />
      {compact && (
        <header className={cn(isCameraMoved && styles.show)}>
          <button type="button" data-testid="atlas-reset-camera-button" onClick={actions.recenter}>
            <CameraFilled /> <div>Reset camera</div>
          </button>
        </header>
      )}
      {!compact && (
        <>
          <div className="pointer-events-none absolute inset-x-3 top-3 z-20 flex items-start justify-between gap-3 pl-10 *:pointer-events-auto">
            {!(stored && isWorldOpen) && (
              <RegionSearch
                regions={regions}
                isTravelling={isTravelling}
                onPreview={setPreviewId}
                onChoose={(regionId) => {
                  setPreviewId(null);
                  selectRegion(regionId);
                }}
                className="w-80 min-w-0 shrink"
              />
            )}
            <div
              className="ml-auto flex shrink-0 gap-2"
              style={{ marginRight: isWorldOpen ? `${x * 100}%` : 0 }}
            >
              {!isWorldOpen && (
                <>
                  <BackgroundMenu />
                  <ViewMenu metrics={metrics} />
                </>
              )}
              <BrainActions actions={actions} pictureName={pictureName} />
            </div>
          </div>
          {shown && !isWorldOpen && (
            <div className="absolute inset-x-3 bottom-4 z-10 flex justify-center">
              <RegionBar
                region={shown}
                exploreRef={exploreRef}
                onLeave={isWhole || !root ? undefined : () => selectRegion(root.id)}
                onExplore={world.open}
                isAnatomyOnly={!!stored}
              />
            </div>
          )}
          {scale && !isWorldOpen && (
            <div className="absolute bottom-20 left-4 z-10 @4xl/brain:bottom-4">
              <ScaleLegend metric={metric} scale={scale} />
            </div>
          )}
        </>
      )}
      {!compact && atlasLabel && !isWorldOpen && (
        <span className={cn(styles.atlasLabel, 'bottom-20! @4xl/brain:bottom-4!')}>
          {atlasLabel}
        </span>
      )}
      {hovered && (
        <PartLabel part={{ ...hovered, color: toColor(hovered.color) }} hint={hintOf(hovered.id)} />
      )}
    </div>
  );
}
