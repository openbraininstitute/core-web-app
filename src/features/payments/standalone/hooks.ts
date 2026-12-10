import { PurchaseCreditsDocument } from '@/api/workspace-manager/gql/graphql';
import { useWorkspaceMutation } from '@/api/workspace-manager/hooks';

export function usePurchaseCreditsMutation() {
  return useWorkspaceMutation(PurchaseCreditsDocument);
}
