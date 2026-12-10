/**
 * Cache rules after a billing write: drop the fields the write changed so the screens that
 * show them read them again (no page reload). Balances come from accounting and may land a
 * moment after the write, so they are always read again rather than computed here.
 */
import type { ApolloCache } from '@apollo/client';

type ViewerBillingField = 'activeSubscription' | 'payments' | 'profile';

function evict(cache: ApolloCache, id: string | undefined, fieldName: string) {
  if (id) cache.evict({ id, fieldName });
}

/** Drops the balance of a lab and of some of its projects. */
export function evictBalances(
  cache: ApolloCache,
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

/** Drops the caller's plan, payments or profile, and the lab's plan when a lab is given. */
export function evictSubscription(
  cache: ApolloCache,
  { virtualLabUuid, viewer }: { virtualLabUuid?: string; viewer: ViewerBillingField[] }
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
