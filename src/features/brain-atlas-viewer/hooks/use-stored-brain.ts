import { useQuery } from '@tanstack/react-query';

import { fetchStoredBrain } from '@/features/brain-atlas-viewer/load/stored-brain';
import { keyBuilderAtlas } from '@/ui/use-query-keys/atlas';

import type { IStoredBrain } from '@/features/brain-atlas-viewer/types';

/** The file of a brain kept in the app; a failure goes to the closest error boundary. */
export function useStoredBrain(stored: IStoredBrain | null) {
  const { data } = useQuery({
    queryKey: keyBuilderAtlas.stored(stored?.file ?? ''),
    queryFn: () => fetchStoredBrain(stored?.file ?? ''),
    enabled: !!stored,
    staleTime: Infinity,
    throwOnError: true,
  });
  return stored ? (data ?? null) : null;
}
