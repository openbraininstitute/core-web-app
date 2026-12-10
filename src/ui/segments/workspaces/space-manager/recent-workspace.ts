import { useCallback } from 'react';

import { SetRecentWorkspaceDocument } from '@/api/workspace-manager/gql/graphql';
import { useWorkspaceMutation } from '@/api/workspace-manager/hooks';

export function useSetRecentWorkspace() {
  const [setRecentWorkspace] = useWorkspaceMutation(SetRecentWorkspaceDocument);
  return useCallback(
    (virtualLabUuid: string, projectUuid: string) => {
      setRecentWorkspace({
        variables: { input: { virtualLabUuid, projectUuid } },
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
