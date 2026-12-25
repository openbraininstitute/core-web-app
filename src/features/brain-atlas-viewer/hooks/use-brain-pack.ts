import { queryOptions, useQuery } from '@tanstack/react-query';

import { fetchBrainPack } from '@/features/brain-atlas-viewer/load/pack-file';
import { keyBuilderAtlas } from '@/ui/use-query-keys/atlas';

import type { IStoredBrain } from '@/features/brain-atlas-viewer/types';

export const brainPackQuery = (file: string) =>
  queryOptions({
    queryKey: keyBuilderAtlas.pack(file),
    queryFn: () => fetchBrainPack(file),
    staleTime: Infinity,
    retry: 1,
  });

export function useBrainPack(file: string | null) {
  const { data, isPending } = useQuery({ ...brainPackQuery(file ?? ''), enabled: !!file });
  return { pack: (file && data) || null, isSettled: !file || !isPending };
}

export function useStoredBrain(stored: IStoredBrain | null) {
  const { data } = useQuery({
    ...brainPackQuery(stored?.file ?? ''),
    enabled: !!stored,
    throwOnError: true,
  });
  return (stored && data) || null;
}
