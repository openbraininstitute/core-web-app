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

type Props = {
  /** The token of the server render. The browser reads the live session instead, so a
   * token refreshed after the page loaded is used at once. */
  accessToken?: string | null;
  children: ReactNode;
};

/** One Apollo client per browser tab (one per request on the server), with the shared
 * normalized cache. */
export function WorkspaceManagerProvider({ accessToken, children }: Props) {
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
