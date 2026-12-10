import { useMutation } from '@apollo/client/react';

import { CreateSubscriptionDocument } from '@/api/workspace-manager/gql/graphql';
import { evictSubscription } from '@/features/payments/cache';

/** After a subscription the plan and the invoices of the caller and the lab are read again. */
export function useCreateSubscriptionMutation(virtualLabUuid?: string) {
  return useMutation(CreateSubscriptionDocument, {
    update(cache) {
      evictSubscription(cache, {
        virtualLabUuid,
        viewer: ['activeSubscription', 'payments'],
      });
    },
  });
}
