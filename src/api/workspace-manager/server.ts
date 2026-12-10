import 'server-only';

import {
  ApolloClient,
  InMemoryCache,
  registerApolloClient,
} from '@apollo/client-integration-nextjs';

import { typePolicies } from '@/api/workspace-manager/cache';
import { makeLink } from '@/api/workspace-manager/link';
import { auth } from '@/auth';

export const { getClient, query, PreloadQuery } = registerApolloClient(
  () =>
    new ApolloClient({
      cache: new InMemoryCache({ typePolicies }),
      link: makeLink(async () => (await auth())?.accessToken),
    })
);
