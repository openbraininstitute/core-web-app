'use client';

import {
  ApolloClient,
  ApolloNextAppProvider,
  InMemoryCache,
} from '@apollo/client-integration-nextjs';

import { typePolicies } from '@/api/workspace-manager/cache';
import { makeLink } from '@/api/workspace-manager/link';
import { getClientSession } from '@/hooks/session';

import type { ReactNode } from 'react';

type TProps = {
  accessToken?: string | null;
  children: ReactNode;
};

export function WorkspaceManagerProvider({ accessToken, children }: TProps) {
  const makeClient = () =>
    new ApolloClient({
      cache: new InMemoryCache({ typePolicies }),
      link: makeLink(
        typeof window === 'undefined'
          ? () => accessToken
          : async () => (await getClientSession())?.accessToken
      ),
    });
  return <ApolloNextAppProvider makeClient={makeClient}>{children}</ApolloNextAppProvider>;
}
