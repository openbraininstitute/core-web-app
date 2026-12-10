import { skipToken, useQuery } from '@apollo/client/react';

import { CreditConversionDocument } from '@/api/workspace-manager/gql/graphql';

import type { CreditConversionQueryVariables } from '@/api/workspace-manager/gql/graphql';

export function useCreditConversionQuery({
  enabled,
  payload,
}: {
  enabled: boolean;
  payload: CreditConversionQueryVariables | null;
}) {
  const { data, loading } = useQuery(
    CreditConversionDocument,
    enabled && payload ? { variables: payload } : skipToken
  );
  return { data: data?.creditConversion ?? null, isFetching: loading };
}
