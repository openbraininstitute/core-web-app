'use client';

import { ErrorBoundary } from 'react-error-boundary';

import { useBrainRegionRootHierarchyQuery } from '@/features/brain-region-hierarchy/context';
import { useHierarchyRuntimeMetadataQuery } from '@/features/brain-region-hierarchy/hooks/use-brain-region-species';
import { SPECIES_TAXONOMY_IDS } from '@/features/brain-region-hierarchy/types';
import { CellCompositionMETypeTree } from '@/features/cell-composition/elements/m-e-type-tree';
import { PanelState } from '@/ui/molecules/panel-state';
import { PanelStatus } from '@/ui/molecules/panel-state/constants';

export function CellCompositionExplorer() {
  const {
    result: { workspaceHierarchyId },
  } = useBrainRegionRootHierarchyQuery();
  const { runtimeHierarchyById } = useHierarchyRuntimeMetadataQuery();
  const isMouse =
    runtimeHierarchyById.get(workspaceHierarchyId)?.species.taxonomyId ===
    SPECIES_TAXONOMY_IDS.MUS_MUSCULUS;

  if (!isMouse) {
    return null;
  }

  return (
    <ErrorBoundary
      fallbackRender={({ resetErrorBoundary }) => (
        <PanelState
          hasRows
          className="text-(--brain-ink)"
          status={PanelStatus.Failed}
          title="The neuron counts could not be shown"
          description="The 3D brain still works."
          onRetry={resetErrorBoundary}
        />
      )}
    >
      <div className="absolute top-0 right-0 flex h-full w-full flex-col gap-2 px-4 py-4 text-(--brain-ink)">
        <CellCompositionMETypeTree />
      </div>
    </ErrorBoundary>
  );
}

export default CellCompositionExplorer;
