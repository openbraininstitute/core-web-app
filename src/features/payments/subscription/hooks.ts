import { CreateSubscriptionDocument } from '@/api/workspace-manager/gql/graphql';
import { useWorkspaceMutation } from '@/api/workspace-manager/hooks';
import { evictSubscription } from '@/features/payments/cache';

export function useCreateSubscriptionMutation(virtualLabUuid?: string) {
  return useWorkspaceMutation(CreateSubscriptionDocument, {
    update(cache) {
      evictSubscription(cache, {
        virtualLabUuid,
        viewer: ['activeSubscription', 'payments'],
      });
    },
  });
}
