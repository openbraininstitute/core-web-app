import { useMutation, useQueryClient } from '@tanstack/react-query';

import { createSubscription } from '@/api/workspace-manager/queries/billing';
import { workspaceManagerKeys } from '@/ui/use-query-keys/workspace-manager';

export function useCreateSubscriptionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createSubscription,
    onSettled: (_, __, { body }) => {
      void queryClient.invalidateQueries({ queryKey: workspaceManagerKeys.mySubscription() });
      void queryClient.invalidateQueries({ queryKey: workspaceManagerKeys.myPayments() });
      if (body.syncBillingAddressToProfile) {
        void queryClient.invalidateQueries({ queryKey: workspaceManagerKeys.profile() });
      }
    },
  });
}
