import {
  ActiveSubscriptionDocument,
  SubscriptionKind,
  SubscriptionStatus,
} from '@/api/workspace-manager/gql/graphql';
import { useWorkspaceQuery } from '@/api/workspace-manager/hooks';

import type { TActiveSubscriptionQuery } from '@/api/workspace-manager/gql/graphql';

export type TActiveSubscription = NonNullable<
  TActiveSubscriptionQuery['viewer']['activeSubscription']
>;

export function useActiveSubscription() {
  const { data, loading, error } = useWorkspaceQuery(ActiveSubscriptionDocument);
  const subscription = data?.viewer.activeSubscription ?? null;

  const forbiddenOperation =
    !!error ||
    subscription?.kind === SubscriptionKind.Free ||
    subscription?.status !== SubscriptionStatus.Active;

  return {
    loading,
    data: subscription,
    forbiddenOperation,
  };
}

export default useActiveSubscription;
