import { useMutation } from '@apollo/client/react';

import { PurchaseCreditsDocument } from '@/api/workspace-manager/gql/graphql';

export function usePurchaseCreditsMutation() {
  return useMutation(PurchaseCreditsDocument);
}
