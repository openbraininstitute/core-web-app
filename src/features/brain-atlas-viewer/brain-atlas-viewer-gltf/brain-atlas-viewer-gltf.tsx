import { CameraFilled } from '@ant-design/icons';
import { useAtomValue, useSetAtom } from 'jotai';
import { useEffect, useMemo, useRef, useState } from 'react';

import { pointedRegionAtom, regionUnderMouseAtom } from '@/features/brain-atlas-viewer/atoms';
import { BackgroundMenu } from '@/features/brain-atlas-viewer/components/background-menu';
import { BrainActions } from '@/features/brain-atlas-viewer/components/brain-actions';
import { PartLabel } from '@/features/brain-atlas-viewer/components/part-label';
import { RegionBar } from '@/features/brain-atlas-viewer/components/region-bar';
import { ScaleLegend } from '@/features/brain-atlas-viewer/components/scale-legend';
import { ViewMenu } from '@/features/brain-atlas-viewer/components/view-menu';
import {
  ANATOMY_ONLY,
  CANNOT_DRAW,
  DetailLevel,
  UNCOVERED,
  WHOLE_BRAIN_COLOR,
} from '@/features/brain-atlas-viewer/constants';
import { formatRegionValue } from '@/features/brain-atlas-viewer/helpers';
import { useAppearance } from '@/features/brain-atlas-viewer/hooks/use-appearance';
import { useBrainLook } from '@/features/brain-atlas-viewer/hooks/use-brain-look';
import { useBrainView } from '@/features/brain-atlas-viewer/hooks/use-brain-view';
import { usePinchGuard } from '@/features/brain-atlas-viewer/hooks/use-pinch-guard';
import { useRegionValues } from '@/features/brain-atlas-viewer/hooks/use-region-values';
import { useSelectedRegion } from '@/features/brain-atlas-viewer/hooks/use-selected-region';
import { brainOriginOf } from '@/features/brain-atlas-viewer/stored-brains';
import { RegionSearch } from '@/features/brain-region-hierarchy/components/region-search';
import { useBrainRegionRootHierarchyQuery } from '@/features/brain-region-hierarchy/context';
import { useHierarchyRuntimeMetadataQuery } from '@/features/brain-region-hierarchy/hooks/use-brain-region-species';
import { SPECIES_TAXONOMY_IDS } from '@/features/brain-region-hierarchy/types';
import { useRegionForecast } from '@/features/region-world/hooks/use-region-data';
import { WHEEL_ZOOMS } from '@/features/viewer-3d/wheel-zooms';
import { cn } from '@/utils/css-class';

import type { IWorldView } from '@/features/brain-atlas-viewer/types';

import styles from '@/features/brain-atlas-viewer/brain-atlas-viewer-gltf/brain-atlas-viewer-gltf.module.css';

interface IBrainAtlasViewerGltfProps {
  className?: string;
  compact?: boolean;
  covered?: IWorldView['covered'];
  isWorldOpen?: boolean;
  isFullScreen?: boolean;
  onFullScreenToggle?: () => void;
  /** A region to show in place of the selected one. */
  previewId?: string | null;
  onExplore?: () => void;
  onLoading(loading: boolean): void;
}

const ATLAS_LABELS: Record<string, string> = {
  [SPECIES_TAXONOMY_IDS.HOMO_SAPIENS]: 'Julich Human Brain Atlas',
  [SPECIES_TAXONOMY_IDS.RATTUS_NORVEGICUS]: 'Waxholm Space Rat Brain Atlas',
};

export function BrainAtlasViewerGltf({
  className,
  compact = false,
  covered = UNCOVERED,
  isWorldOpen = false,
  isFullScreen = false,
  onFullScreenToggle,
  previewId: givenPreviewId = null,
  onExplore,
  onLoading,
}: IBrainAtlasViewerGltfProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const {
    loading,
    result: { root, workspaceHierarchyId },
  } = useBrainRegionRootHierarchyQuery();
  const { runtimeHierarchyById } = useHierarchyRuntimeMetadataQuery();
  const hierarchyMeta = runtimeHierarchyById.get(workspaceHierarchyId);
  const origin = loading ? null : brainOriginOf(hierarchyMeta);
  const stored = origin?.stored;
  const atlasLabel = stored?.label ?? ATLAS_LABELS[hierarchyMeta?.species.taxonomyId ?? ''];
  const { selectedId, selectRegion } = useSelectedRegion({ storedFile: stored?.file, isWorldOpen });
  const [searchPreviewId, setSearchPreviewId] = useState<string | null>(null);
  const previewId = givenPreviewId ?? searchPreviewId;
  const { toColor } = useBrainLook();
  const { tree, regions, shapeless, values } = useRegionValues({
    origin,
    root,
    withNeurons: !compact,
  });
  const { appearance, metrics, metric, scale, shown: metricValues } = useAppearance(values);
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
    else onExplore?.();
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

  usePinchGuard(containerRef);

  if (isUnavailable) throw new Error(CANNOT_DRAW);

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
          <button
            type="button"
            data-testid="atlas-reset-camera-button"
            onClick={actions.resetCamera}
          >
            <CameraFilled /> <div>Reset camera</div>
          </button>
        </header>
      )}
      {!compact && (
        <>
          <div
            className="@container/controls pointer-events-none absolute top-3 left-3 z-20 flex items-start justify-between gap-3 *:pointer-events-auto"
            style={{ right: `calc(${isWorldOpen ? x * 100 : 0}% + 0.75rem)` }}
          >
            {tree && !(stored && isWorldOpen) && (
              <RegionSearch
                tree={tree}
                shapeless={shapeless}
                selectedId={selectedId}
                isTravelling={isTravelling}
                onPreview={setSearchPreviewId}
                onChoose={(regionId) => {
                  setSearchPreviewId(null);
                  selectRegion(regionId);
                }}
                className="w-96 min-w-0 shrink"
                panelClassName={appearance.background.surface}
              />
            )}
            <div className="ml-auto flex shrink-0 gap-2">
              <BackgroundMenu />
              <ViewMenu metrics={metrics} />
              <BrainActions
                actions={actions}
                pictureName={pictureName}
                isFullScreen={isFullScreen}
                onFullScreenToggle={() => onFullScreenToggle?.()}
              />
            </div>
          </div>
          {shown && !isWorldOpen && (
            <div className="absolute inset-x-3 bottom-4 z-10 flex justify-center">
              <RegionBar
                region={shown}
                exploreRef={exploreRef}
                onLeave={isWhole || !root ? undefined : () => selectRegion(root.id)}
                onExplore={() => onExplore?.()}
                isAnatomyOnly={!!stored}
              />
            </div>
          )}
          {scale && (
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
