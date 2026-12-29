'use client';

import { useMemo } from 'react';

import { Loader } from '@/components/loader';
import { AllSpeciesAtlasCard } from '@/features/brain-atlas-viewer/all-species/all-species-atlas-card';
import { SPECIES_GRID_CLASS } from '@/features/brain-atlas-viewer/all-species/constants';
import {
  hasSpeciesAtlasPreview,
  orderHierarchiesBySpeciesDisplayNames,
} from '@/features/brain-region-hierarchy/helpers';
import { useHierarchyRuntimeMetadataQuery } from '@/features/brain-region-hierarchy/hooks/use-brain-region-species';

export function AllSpeciesAtlasGrid() {
  const { runtimeHierarchies, loading } = useHierarchyRuntimeMetadataQuery();
  const orderedHierarchies = useMemo(
    () =>
      orderHierarchiesBySpeciesDisplayNames(runtimeHierarchies).filter((hierarchy) =>
        hasSpeciesAtlasPreview(hierarchy)
      ),
    [runtimeHierarchies]
  );

  if (loading) {
    return (
      <div className="flex min-h-64 w-full items-center justify-center py-12">
        <Loader className="text-primary-8" />
      </div>
    );
  }

  if (!orderedHierarchies.length) {
    return (
      <div className="flex min-h-64 w-full items-center justify-center px-6 py-12 text-center text-primary-8">
        No species atlases are available.
      </div>
    );
  }

  return (
    <div
      id="all-species-atlas-grid"
      data-testid="all-species-atlas-grid"
      className="@container mr-2.5 grid min-h-full p-1"
    >
      <ul className={SPECIES_GRID_CLASS}>
        {orderedHierarchies.map((hierarchy) => (
          <li key={hierarchy.id} className="grid min-h-0 min-w-0">
            <AllSpeciesAtlasCard hierarchy={hierarchy} />
          </li>
        ))}
      </ul>
    </div>
  );
}
