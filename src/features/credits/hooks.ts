import { CreditConversionDocument } from '@/api/workspace-manager/gql/graphql';
import { skipToken, useWorkspaceQuery } from '@/api/workspace-manager/hooks';

import type { TCreditConversionQueryVariables } from '@/api/workspace-manager/gql/graphql';

export function useCreditConversionQuery({
  enabled,
  payload,
}: {
  enabled: boolean;
  payload: TCreditConversionQueryVariables | null;
}) {
  const { data, loading } = useWorkspaceQuery(
    CreditConversionDocument,
    enabled && payload ? { variables: payload } : skipToken
  );
  return { data: data?.creditConversion ?? null, isFetching: loading };
}
