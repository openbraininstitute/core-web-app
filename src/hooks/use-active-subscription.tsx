import { useQuery } from '@apollo/client/react';

import { ActiveSubscriptionDocument } from '@/api/workspace-manager/gql/graphql';

import type { ActiveSubscriptionQuery } from '@/api/workspace-manager/gql/graphql';

export type ActiveSubscription = NonNullable<
  ActiveSubscriptionQuery['viewer']['activeSubscription']
>;

/** The caller's plan, and whether paid features are off (free, not active, or unknown). */
export function useActiveSubscription() {
  const { data, loading, error } = useQuery(ActiveSubscriptionDocument);
  const subscription = data?.viewer.activeSubscription ?? null;

  const forbiddenOperation =
    !!error || subscription?.kind === 'FREE' || subscription?.status !== 'ACTIVE';

  return {
    loading,
    data: subscription,
    forbiddenOperation,
  };
}

export default useActiveSubscription;
