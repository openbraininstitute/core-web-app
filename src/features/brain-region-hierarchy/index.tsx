'use client';

import { userJourneyTracker } from '@/components/explore-section/Literature/user-journey';
import { BACKGROUNDS, BrainBackground } from '@/features/brain-atlas-viewer/constants';
import { useRegionValues } from '@/features/brain-atlas-viewer/hooks/use-region-values';
import { brainOriginOf } from '@/features/brain-atlas-viewer/stored-brains';
import { LockedRegionField } from '@/features/brain-region-hierarchy/components/region-field';
import { RegionSearch } from '@/features/brain-region-hierarchy/components/region-search';
import { TreePlace, WHOLE_BRAIN } from '@/features/brain-region-hierarchy/constants';
import { useBrainRegionRootHierarchyQuery } from '@/features/brain-region-hierarchy/context';
import { useWorkspaceHierarchyRegistry } from '@/features/brain-region-hierarchy/hooks';
import { useHierarchyRuntimeMetadataQuery } from '@/features/brain-region-hierarchy/hooks/use-brain-region-species';
import { useRetryFailedQueries } from '@/ui/hooks/use-retry-failed-queries';
import { PanelState } from '@/ui/molecules/panel-state';
import { PanelStatus } from '@/ui/molecules/panel-state/constants';
import { Skeleton } from '@/ui/molecules/skeleton';
import { cn } from '@/utils/css-class';

import type { ComponentProps } from 'react';
import type { IBrainRegionHierarchy } from '@/api/entitycore/types/entities/brain-region';

const SURFACE = BACKGROUNDS[BrainBackground.Glass].surface;

export function BrainRegionHierarchy({
  onChoose,
  onPreview,
  onOpenChange,
  isUnfolding = false,
}: Pick<ComponentProps<typeof RegionSearch>, 'onPreview' | 'onOpenChange'> & {
  onChoose?: (region: IBrainRegionHierarchy) => void;
  /** A field named after the region, with the tree under it while in use. */
  isUnfolding?: boolean;
}) {
  const {
    result: { root, options, workspaceHierarchyId },
    loading,
  } = useBrainRegionRootHierarchyQuery();
  const { runtimeHierarchyById } = useHierarchyRuntimeMetadataQuery();
  const { changeBrainRegion, selectedBrainRegion } = useWorkspaceHierarchyRegistry();
  const atlasId = brainOriginOf(runtimeHierarchyById.get(workspaceHierarchyId))?.atlasId;
  const { tree, shapeless } = useRegionValues({
    origin: atlasId ? { atlasId } : null,
    root,
    withNeurons: false,
  });
  const retry = useRetryFailedQueries();

  if (isUnfolding && loading) return <Skeleton className="h-12.5 w-full rounded-full" />;

  if (loading) {
    return (
      <PanelState
        hasRows
        className="text-primary-9"
        status={PanelStatus.Loading}
        title="Loading brain regions"
      />
    );
  }

  if (!tree) {
    return (
      <PanelState
        hasRows
        className="text-primary-9"
        status={PanelStatus.Failed}
        title="The brain regions did not arrive"
        description="Try again in a moment."
        onRetry={retry}
      />
    );
  }

  if (isUnfolding && tree.children.length === 0) {
    return <LockedRegionField value={WHOLE_BRAIN} note="No data by region yet" />;
  }

  const choose = (regionId: string) => {
    const region = options.find(({ value }) => value === regionId)?.data;
    if (!region) return;
    changeBrainRegion(region);
    userJourneyTracker.registerBrainRegionClick(region.name);
    onChoose?.(region);
  };

  return (
    <RegionSearch
      tree={tree}
      shapeless={shapeless}
      selectedId={selectedBrainRegion?.id}
      onChoose={choose}
      onPreview={onPreview}
      onOpenChange={onOpenChange}
      place={isUnfolding ? TreePlace.Unfolded : TreePlace.Always}
      panelClassName={SURFACE}
      className={cn(SURFACE, isUnfolding && 'shrink-0 bg-white not-focus-within:hover:bg-gray-100')}
    />
  );
}

export default BrainRegionHierarchy;
