import { useQuery } from '@tanstack/react-query';

import { brainRegionAtlasQueryOptions } from '@/features/brain-atlas-viewer/queries';

export const useBrainRegionAtlasQuery = ({ id }: { id?: string }) => {
  const { data, isLoading, error } = useQuery({
    ...brainRegionAtlasQueryOptions(id ?? ''),
    enabled: !!id,
  });

  return {
    result: { atlas: data?.data },
    loadingAtlas: isLoading,
    error,
  };
};
