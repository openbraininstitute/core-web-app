import { useQuery } from '@tanstack/react-query';

import { getMySubscription } from '@/api/workspace-manager/queries/billing';
import { SubscriptionKind, SubscriptionStatus } from '@/api/workspace-manager/types/schema';
import { workspaceManagerKeys } from '@/ui/use-query-keys/workspace-manager';

export function useActiveSubscription() {
  const { data, isLoading, isError } = useQuery({
    queryKey: workspaceManagerKeys.mySubscription(),
    queryFn: getMySubscription,
  });
  const subscription = data ?? null;

  const forbiddenOperation =
    isError ||
    subscription?.kind === SubscriptionKind.Free ||
    subscription?.status !== SubscriptionStatus.Active;

  return {
    loading: isLoading,
    data: subscription,
    forbiddenOperation,
  };
}

export default useActiveSubscription;
