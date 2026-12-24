import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

/** Asks again for every query on the screen that failed. */
export function useRetryFailedQueries() {
  const queryClient = useQueryClient();
  return useCallback(
    () =>
      void queryClient.refetchQueries({
        type: 'active',
        predicate: ({ state }) => state.status === 'error',
      }),
    [queryClient]
  );
}
