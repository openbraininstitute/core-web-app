'use client';

import { useAtomValue } from 'jotai';

import { userJourneyTracker } from '@/components/explore-section/Literature/user-journey';
import { BACKGROUNDS, BrainBackground } from '@/features/brain-atlas-viewer/constants';
import { useRegionValues } from '@/features/brain-atlas-viewer/hooks/use-region-values';
import { brainOriginOf } from '@/features/brain-atlas-viewer/stored-brains';
import { LockedRegionField } from '@/features/brain-region-hierarchy/components/region-field';
import { RegionSearch } from '@/features/brain-region-hierarchy/components/region-search';
import { WHOLE_BRAIN } from '@/features/brain-region-hierarchy/constants';
import {
  speciesSelectionModeAtom,
  useBrainRegionRootHierarchyQuery,
} from '@/features/brain-region-hierarchy/context';
import { useWorkspaceHierarchyRegistry } from '@/features/brain-region-hierarchy/hooks';
import { useHierarchyRuntimeMetadataQuery } from '@/features/brain-region-hierarchy/hooks/use-brain-region-species';
import { SpeciesSelectionMode } from '@/features/brain-region-hierarchy/types';
import { useRetryFailedQueries } from '@/ui/hooks/use-retry-failed-queries';
import { Skeleton } from '@/ui/molecules/skeleton';
import { cn } from '@/utils/css-class';

import type { ComponentProps } from 'react';

const SURFACE = BACKGROUNDS[BrainBackground.Glass].surface;

type TBrainRegionHierarchyProps = Pick<
  ComponentProps<typeof RegionSearch>,
  'place' | 'onOpenChange' | 'onPreview' | 'className'
>;

function RegionsOfSpecies({ onPreview, className, ...search }: TBrainRegionHierarchyProps) {
  const {
    result: { root, options, workspaceHierarchyId },
    loading,
  } = useBrainRegionRootHierarchyQuery();
  const { runtimeHierarchyById } = useHierarchyRuntimeMetadataQuery();
  const { changeBrainRegion, selectedBrainRegion, isUiLoading } = useWorkspaceHierarchyRegistry();
  const atlasId = brainOriginOf(runtimeHierarchyById.get(workspaceHierarchyId))?.atlasId;
  const { tree, shapeless } = useRegionValues({
    origin: atlasId && onPreview ? { atlasId } : null,
    root,
    withNeurons: false,
  });
  const retry = useRetryFailedQueries();

  if (loading || (tree && isUiLoading)) {
    return <Skeleton className={cn('h-12.5 w-full rounded-full', className)} />;
  }

  if (!tree) {
    return (
      <LockedRegionField note="The regions did not arrive" onRetry={retry} className={className} />
    );
  }

  if (tree.children.length === 0) {
    return (
      <LockedRegionField value={WHOLE_BRAIN} note="No data by region yet" className={className} />
    );
  }

  const choose = (regionId: string) => {
    const region = options.find(({ value }) => value === regionId)?.data;
    if (!region) return;
    changeBrainRegion(region);
    userJourneyTracker.registerBrainRegionClick(region.name);
  };

  return (
    <RegionSearch
      {...search}
      tree={tree}
      shapeless={shapeless}
      selectedId={selectedBrainRegion?.id}
      onChoose={choose}
      onPreview={onPreview}
      panelClassName={SURFACE}
      className={cn(SURFACE, 'shrink-0 bg-white not-focus-within:hover:bg-gray-100', className)}
    />
  );
}

export function BrainRegionHierarchy(props: TBrainRegionHierarchyProps) {
  const isAllSpecies = useAtomValue(speciesSelectionModeAtom) === SpeciesSelectionMode.All;
  return isAllSpecies ? (
    <LockedRegionField note="Choose a species first" className={props.className} />
  ) : (
    <RegionsOfSpecies {...props} />
  );
}

export default BrainRegionHierarchy;
