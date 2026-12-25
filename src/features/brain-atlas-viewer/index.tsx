'use client';

import { useQueryErrorResetBoundary } from '@tanstack/react-query';
import { useAtomValue } from 'jotai';
import { AnimatePresence } from 'motion/react';
import Image from 'next/image';
import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { match } from 'ts-pattern';

import { Loader } from '@/components/loader';
import { AllSpeciesAtlasGrid } from '@/features/brain-atlas-viewer/all-species/all-species-atlas-grid';
import { BrainAtlasViewerGltf } from '@/features/brain-atlas-viewer/brain-atlas-viewer-gltf';
import { DataMenuToggle } from '@/features/brain-atlas-viewer/components/data-menu-toggle';
import { NoBrain } from '@/features/brain-atlas-viewer/components/no-brain';
import { FullScreen } from '@/features/brain-atlas-viewer/full-screen';
import { useRegionWorld } from '@/features/brain-atlas-viewer/hooks/use-region-world';
import { brainOriginOf } from '@/features/brain-atlas-viewer/stored-brains';
import {
  speciesSelectionModeAtom,
  useBrainRegionRootHierarchyQuery,
} from '@/features/brain-region-hierarchy/context';
import { useHierarchyRuntimeMetadataQuery } from '@/features/brain-region-hierarchy/hooks/use-brain-region-species';
import {
  SPECIES_IMAGE_MAP,
  SPECIES_TAXONOMY_IDS,
  SpeciesSelectionMode,
} from '@/features/brain-region-hierarchy/types';
import { RegionWorld } from '@/features/region-world/components/region-world';
import { useMediaQuery } from '@/ui/hooks/use-media-query';
import { PanelState } from '@/ui/molecules/panel-state';
import { PanelStatus } from '@/ui/molecules/panel-state/constants';
import { cn } from '@/utils/css-class';

const WORLD_PLACE =
  'absolute inset-x-0 bottom-0 z-30 h-1/2 [--world-fade:0%] [--world-way:to_bottom] lg:inset-y-0 lg:left-1/2 lg:h-auto lg:[--world-fade:14%] lg:[--world-way:to_right]';
const WORLD_COVERS_HALF = { x: 0.5, y: 0 };
const WORLD_COVERS_QUARTER = { x: 0.25, y: 0 };
const WORLD_COVERS_BOTTOM = { x: 0, y: 0.5 };
const WORLD_COVERS_NOTHING = { x: 0, y: 0 };

function FocusedAtlasViewer({ children }: { children?: ReactNode }) {
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const { reset: resetQueries } = useQueryErrorResetBoundary();

  const {
    result: { workspaceHierarchyId },
  } = useBrainRegionRootHierarchyQuery();
  const { runtimeHierarchyById, loading } = useHierarchyRuntimeMetadataQuery();

  const hierarchyMeta = runtimeHierarchyById.get(workspaceHierarchyId);
  const taxonomyId = hierarchyMeta?.species.taxonomyId;
  const hasAtlas = !!brainOriginOf(hierarchyMeta);
  const isMouse = taxonomyId === SPECIES_TAXONOMY_IDS.MUS_MUSCULUS;
  const speciesImage = taxonomyId ? SPECIES_IMAGE_MAP[taxonomyId] : undefined;

  const world = useRegionWorld();
  const isSideBySide = useMediaQuery('(min-width: 1024px)');
  const hasChart = isMouse && !isFullScreen;
  const covered = match({ isSideBySide, hasChart })
    .with({ isSideBySide: true, hasChart: true }, () => WORLD_COVERS_QUARTER)
    .with({ isSideBySide: true, hasChart: false }, () => WORLD_COVERS_HALF)
    .with({ isSideBySide: false, hasChart: true }, () => WORLD_COVERS_NOTHING)
    .otherwise(() => WORLD_COVERS_BOTTOM);
  const handleFullScreenToggle = useCallback(() => {
    setIsFullScreen((prev) => !prev);
  }, []);

  const picture = speciesImage && (
    <Image
      src={speciesImage}
      alt={hierarchyMeta?.species.name ?? 'Species'}
      width={960}
      height={720}
      className="max-h-full max-w-full rounded-2xl bg-primary-9 object-contain p-8"
      priority
    />
  );

  const atlasViewer = (
    <ErrorBoundary
      resetKeys={[workspaceHierarchyId]}
      onReset={resetQueries}
      fallbackRender={({ resetErrorBoundary }) =>
        picture ? (
          <div className="flex h-full items-center justify-center p-8">{picture}</div>
        ) : (
          <PanelState
            className="text-(--brain-ink)"
            status={PanelStatus.Failed}
            title="The 3D brain could not be shown"
            onRetry={resetErrorBoundary}
          />
        )
      }
    >
      {isLoading && (
        <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-(--brain-backdrop)/50">
          <Loader className="text-(--brain-ink)/60" />
        </div>
      )}
      <BrainAtlasViewerGltf
        className="h-full w-full"
        covered={covered}
        isWorldOpen={world.isOpen}
        onExplore={world.open}
        onLoading={setIsLoading}
      />
    </ErrorBoundary>
  );
  if (loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader className="text-(--brain-ink)/60" />
      </div>
    );
  }

  if (!hasAtlas) {
    return (
      <div className="relative h-full min-h-0 w-full">
        <div className="flex h-1/2 items-center justify-center overflow-y-auto p-6 lg:h-full lg:w-1/2">
          {picture ?? <NoBrain taxonomyId={taxonomyId} />}
        </div>
        <RegionWorld taxonomyId={taxonomyId} className={WORLD_PLACE} />
      </div>
    );
  }

  return (
    <div
      className={cn(
        'flex flex-col lg:flex-row',
        isFullScreen
          ? 'fixed inset-0 z-9999 bg-(--brain-backdrop)'
          : 'relative h-full min-h-0 w-full'
      )}
    >
      <div
        className={cn(
          'relative min-h-0 w-full',
          isFullScreen ? '[--brain-corner:2.5rem]' : '[--brain-corner:5rem]',
          hasChart ? 'h-1/2 lg:h-full lg:flex-2' : 'h-full'
        )}
      >
        <div className="absolute top-4 left-3 z-50 flex gap-2">
          <FullScreen isFullScreen={isFullScreen} onToggle={handleFullScreenToggle} />
          <DataMenuToggle className={cn(isFullScreen && 'hidden')} />
        </div>
        {atlasViewer}
      </div>
      {hasChart && (
        <div className="relative h-1/2 min-h-0 w-full lg:h-full lg:flex-1">{children}</div>
      )}
      <AnimatePresence>
        {world.isOpen && (
          <RegionWorld
            key="region-world"
            atlasId={hierarchyMeta?.atlasId}
            taxonomyId={taxonomyId}
            onLeave={world.close}
            className={WORLD_PLACE}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

export function AtlasViewer({ children }: { children?: ReactNode }) {
  const speciesSelectionMode = useAtomValue(speciesSelectionModeAtom);
  const isAllSpeciesMode = speciesSelectionMode === SpeciesSelectionMode.All;
  const [keepAllGridMounted, setKeepAllGridMounted] = useState(isAllSpeciesMode);

  useEffect(() => {
    if (isAllSpeciesMode) {
      setKeepAllGridMounted(true);
    }
  }, [isAllSpeciesMode]);

  return (
    <div className="grid h-full min-h-0 w-full grid-cols-1 grid-rows-1">
      {keepAllGridMounted && (
        <div
          aria-hidden={!isAllSpeciesMode}
          className={cn(
            'col-start-1 row-start-1 h-full min-h-0 w-full overflow-y-auto overscroll-contain pb-3 secondary-scrollbar',
            !isAllSpeciesMode && 'pointer-events-none invisible'
          )}
        >
          <AllSpeciesAtlasGrid />
        </div>
      )}
      {!isAllSpeciesMode && (
        <div className="col-start-1 row-start-1 h-full min-h-0 w-full overflow-hidden">
          <FocusedAtlasViewer>{children}</FocusedAtlasViewer>
        </div>
      )}
    </div>
  );
}

export { BrainAtlasViewerGltf };
export default AtlasViewer;
