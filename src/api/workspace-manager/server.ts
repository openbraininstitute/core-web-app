import 'server-only';

import {
  ApolloClient,
  InMemoryCache,
  registerApolloClient,
} from '@apollo/client-integration-nextjs';

import { typePolicies } from '@/api/workspace-manager/cache';
import { makeLink } from '@/api/workspace-manager/link';
import { auth } from '@/auth';

/**
 * Workspace manager reads for React Server Components, one client per request.
 * - `query`: data a server component needs itself (redirects, metadata).
 * - `PreloadQuery`: starts a query on the server and streams its result into the browser
 *   cache, where the client component's `useSuspenseQuery` with the same document and
 *   variables picks it up with no second request.
 */
export const { getClient, query, PreloadQuery } = registerApolloClient(
  () =>
    new ApolloClient({
      cache: new InMemoryCache({ typePolicies }),
      link: makeLink(async () => (await auth())?.accessToken),
    })
);
