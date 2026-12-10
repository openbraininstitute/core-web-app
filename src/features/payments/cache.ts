import type { TWorkspaceCache } from '@/api/workspace-manager/types';

type TViewerBillingField = 'activeSubscription' | 'payments' | 'profile';

function evict(cache: TWorkspaceCache, id: string | undefined, fieldName: string) {
  if (id) cache.evict({ id, fieldName });
}

export function evictBalances(
  cache: TWorkspaceCache,
  { virtualLabUuid, projectUuids = [] }: { virtualLabUuid?: string; projectUuids?: string[] }
) {
  if (virtualLabUuid) {
    evict(cache, cache.identify({ __typename: 'VirtualLab', uuid: virtualLabUuid }), 'balance');
  }
  for (const uuid of projectUuids) {
    evict(cache, cache.identify({ __typename: 'Project', uuid }), 'balance');
  }
  cache.gc();
}

export function evictSubscription(
  cache: TWorkspaceCache,
  { virtualLabUuid, viewer }: { virtualLabUuid?: string; viewer: TViewerBillingField[] }
) {
  const viewerId = cache.identify({ __typename: 'Viewer' });
  for (const fieldName of viewer) evict(cache, viewerId, fieldName);
  if (virtualLabUuid) {
    evict(
      cache,
      cache.identify({ __typename: 'VirtualLab', uuid: virtualLabUuid }),
      'subscription'
    );
  }
  cache.gc();
}
