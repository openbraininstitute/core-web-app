'use client';

import { useAtomValue } from 'jotai';

import { useAppNotification } from '@/components/notification';
import { ATLAS_3D_VIEWER_ERROR_MESSAGE_KEY } from '@/features/brain-atlas-viewer/brain-atlas-viewer-gltf/constants';
import { BrainRegionHierarchy } from '@/features/brain-region-hierarchy';
import { SpeciesSelector } from '@/features/brain-region-hierarchy/components/species-selector';
import { SPECIES_FIELD_EDGE } from '@/features/brain-region-hierarchy/constants';
import { allowAllSpeciesAtom } from '@/features/brain-region-hierarchy/context';
import { useWorkspaceHierarchyRegistry } from '@/features/brain-region-hierarchy/hooks';
import { SpeciesSelectionMode } from '@/features/brain-region-hierarchy/types';
import { cn } from '@/utils/css-class';

type TSpeciesBannerProps = {
  classNames?: { container?: string; selector?: string };
  /** Pin the banner to a 40px pill instead of the default 50px, for rows of h-10 controls. */
  compact?: boolean;
};

export function SpeciesBanner({ classNames, compact }: TSpeciesBannerProps) {
  const notifier = useAppNotification();
  const {
    changeBulkStoreHierarchySpecies,
    displaySpecies,
    isUiLoading,
    speciesSelectionMode,
    workspaceHierarchyId,
    remoteAvailableHierarchies,
  } = useWorkspaceHierarchyRegistry();
  const allowAllSpecies = useAtomValue(allowAllSpeciesAtom);

  const handleSpeciesChange = (hIdOrMode: string) => {
    changeBulkStoreHierarchySpecies(hIdOrMode);
    notifier.destroy(ATLAS_3D_VIEWER_ERROR_MESSAGE_KEY);
  };

  return (
    <div
      id="brain-region-entities-switcher"
      data-testid="brain-region-entities-switcher"
      className={cn(
        'flex flex-col items-center justify-between gap-2 ml-0.5',
        classNames?.container
      )}
    >
      <div
        id="atlas-regions-selector"
        data-testid="atlas-regions-selector"
        data-label="brain-region-banner"
        className={cn(
          'border-gray-100 border borders relative flex w-full items-center rounded-full',
          // Compact leaves only 2px around the segments, so hover fills bleed past the
          // rounded ends unless children are clipped and stretched to the inner box.
          compact ? 'h-10 items-stretch overflow-hidden' : 'h-12.5',
          classNames?.selector
        )}
      >
        <div
          className={cn(
            'w-full min-w-0 rounded-[inherit] pr-3 pl-4 hover:bg-gray-100',
            compact && 'flex items-center'
          )}
        >
          <SpeciesSelector
            className={compact ? 'py-0' : undefined}
            displaySpecies={displaySpecies}
            workspaceHierarchyId={workspaceHierarchyId}
            isAllMode={speciesSelectionMode === SpeciesSelectionMode.All}
            isLoading={isUiLoading}
            allowAllSpecies={allowAllSpecies}
            remoteAvailableHierarchies={remoteAvailableHierarchies}
            onSpeciesChange={handleSpeciesChange}
          />
        </div>
      </div>
    </div>
  );
}

export function RegionBanner({ className }: { className?: string }) {
  return (
    <div className={cn('flex max-w-full gap-2', className)}>
      <SpeciesBanner
        compact
        classNames={{ container: 'ml-0 w-48 shrink-0', selector: SPECIES_FIELD_EDGE }}
      />
      <BrainRegionHierarchy className="h-10 min-w-0 flex-1" />
    </div>
  );
}
