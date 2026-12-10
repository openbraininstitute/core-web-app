import { useMutation } from '@apollo/client/react';
import { useCallback } from 'react';

import { SpaceManagerSetRecentWorkspaceDocument } from '@/api/workspace-manager/gql/graphql';

/**
 * Remembers the workspace the user opens. Best effort, as before: a failure (NOT_A_MEMBER for a
 * project the caller was just removed from, an outage) changes nothing on screen.
 */
export function useSetRecentWorkspace() {
  const [setRecentWorkspace] = useMutation(SpaceManagerSetRecentWorkspaceDocument);
  return useCallback(
    (virtualLabUuid: string, projectUuid: string) => {
      setRecentWorkspace({
        variables: { input: { virtualLabUuid, projectUuid } },
        // `viewer.recentWorkspace` is read again by whoever shows it next.
        update: (cache) => {
          cache.evict({
            id: cache.identify({ __typename: 'Viewer' }),
            fieldName: 'recentWorkspace',
          });
          cache.gc();
        },
      }).catch(() => undefined);
    },
    [setRecentWorkspace]
  );
}
