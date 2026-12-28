import { useState } from 'react';

import { useBrainRegionRootHierarchyQuery } from '@/features/brain-region-hierarchy/context';
import { useWorkspaceHierarchyRegistry } from '@/features/brain-region-hierarchy/hooks';

export function useSelectedRegion({
  storedFile,
  isWorldOpen,
}: {
  storedFile?: string;
  isWorldOpen: boolean;
}) {
  const {
    result: { root, options },
  } = useBrainRegionRootHierarchyQuery();
  const { selectedBrainRegion, changeBrainRegion } = useWorkspaceHierarchyRegistry();
  const [storedPart, setStoredPart] = useState<{ file: string; id: string } | null>(null);

  const selectRegion = (regionId: string) => {
    if (storedFile) {
      setStoredPart({ file: storedFile, id: regionId });
      return;
    }
    const region = options.find(({ value }) => value === regionId)?.data;
    if (region) changeBrainRegion(region);
  };

  const storedPartId = !isWorldOpen && storedPart?.file === storedFile ? storedPart?.id : undefined;
  const selectedId = storedFile ? (storedPartId ?? root?.id) : selectedBrainRegion?.id;
  return { selectedId, selectRegion };
}
