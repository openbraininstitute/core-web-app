'use client';

import {
  skipToken,
  useApolloClient,
  useLazyQuery,
  useMutation,
  useQuery,
  useSuspenseQuery,
} from '@apollo/client/react';

export { skipToken };
export const useWorkspaceQuery = useQuery;
export const useWorkspaceSuspenseQuery = useSuspenseQuery;
export const useWorkspaceLazyQuery = useLazyQuery;
export const useWorkspaceMutation = useMutation;
export const useWorkspaceClient = useApolloClient;
