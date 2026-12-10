import { useMutation, useQueryClient } from '@tanstack/react-query';

import { purchaseCredits } from '@/api/workspace-manager/queries/billing';
import { workspaceManagerKeys } from '@/ui/use-query-keys/workspace-manager';

export function usePurchaseCreditsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: purchaseCredits,
    onSuccess: (_, { virtualLabId, body }) => {
      void queryClient.invalidateQueries({ queryKey: workspaceManagerKeys.myPayments() });
      if (body.syncBillingAddressToProfile) {
        void queryClient.invalidateQueries({ queryKey: workspaceManagerKeys.profile() });
      }
      window.setTimeout(() => {
        void queryClient.invalidateQueries({
          queryKey: workspaceManagerKeys.labBalance(virtualLabId),
        });
      }, 1_000);
    },
  });
}
