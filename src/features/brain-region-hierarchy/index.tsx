'use client';

import { userJourneyTracker } from '@/components/explore-section/Literature/user-journey';
import { BACKGROUNDS, BrainBackground } from '@/features/brain-atlas-viewer/constants';
import { useRegionValues } from '@/features/brain-atlas-viewer/hooks/use-region-values';
import { brainOriginOf } from '@/features/brain-atlas-viewer/stored-brains';
import { RegionSearch } from '@/features/brain-region-hierarchy/components/region-search';
import { useBrainRegionRootHierarchyQuery } from '@/features/brain-region-hierarchy/context';
import { normalizeBrainRegionName } from '@/features/brain-region-hierarchy/helpers';
import { useWorkspaceHierarchyRegistry } from '@/features/brain-region-hierarchy/hooks';
import { useHierarchyRuntimeMetadataQuery } from '@/features/brain-region-hierarchy/hooks/use-brain-region-species';
import { useRetryFailedQueries } from '@/ui/hooks/use-retry-failed-queries';
import { PanelState } from '@/ui/molecules/panel-state';
import { PanelStatus } from '@/ui/molecules/panel-state/constants';
import { Skeleton } from '@/ui/molecules/skeleton';
import { cn } from '@/utils/css-class';

import type { IBrainRegionHierarchy } from '@/api/entitycore/types/entities/brain-region';

const SURFACE = BACKGROUNDS[BrainBackground.Glass].surface;

export function BrainRegionHierarchy({
  onChoose,
  isFloating = false,
}: {
  onChoose?: (region: IBrainRegionHierarchy) => void;
  /** A search box named after the region, which opens the tree over the page. */
  isFloating?: boolean;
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

  if (isFloating && loading) return <Skeleton className="h-9 w-full rounded-full" />;
  if (isFloating && !tree?.children.length) return null;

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

  const choose = (regionId: string) => {
    const region = options.find(({ value }) => value === regionId)?.data;
    if (!region) return;
    changeBrainRegion(region);
    userJourneyTracker.registerBrainRegionClick(region.name);
    onChoose?.(region);
  };

  const search = {
    root: tree,
    shapeless,
    selectedId: selectedBrainRegion?.id,
    onChoose: choose,
    className: SURFACE,
  };
  if (!isFloating) return <RegionSearch {...search} isInline />;

  const isNamed = selectedBrainRegion && selectedBrainRegion.id !== tree.id;
  return (
    <RegionSearch
      {...search}
      placeholder={isNamed ? normalizeBrainRegionName(selectedBrainRegion.name) : undefined}
      inputClassName={cn('h-9', isNamed && 'font-semibold placeholder:text-(--brain-ink)')}
      panelClassName={SURFACE}
    />
  );
}

export default BrainRegionHierarchy;
