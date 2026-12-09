/**
 * The request chain, shared by the browser, SSR and React Server Components:
 *
 *   idempotency key → retry → bearer token → HTTP
 *
 * - The key is set before the retry, so every retry of one mutation sends the same key.
 * - The token is read after the retry, so a retry sends a token refreshed in the meantime.
 * - Retries cover requests that got no answer or a 503 (`SERVICE_BUSY`, nothing written),
 *   for queries and for mutations that carry a key. Others are never sent twice.
 * - Identical queries in flight share one request (Apollo's query deduplication, on by
 *   default). The server batches its own Keycloak and SQL reads per request (DataLoaders),
 *   so one document per screen is the unit that costs least.
 */
import { ApolloLink, HttpLink } from '@apollo/client';
import { ServerError } from '@apollo/client/errors';
import { SetContextLink } from '@apollo/client/link/context';
import { RetryLink } from '@apollo/client/link/retry';
import { getMainDefinition } from '@apollo/client/utilities';

import { idempotencyLink } from '@/api/workspace-manager/idempotency';
import { config } from '@/config';

export type TokenGetter = () => Promise<string | null | undefined> | string | null | undefined;

/** Served beside the old REST routes, at the same base path (workspace-manager `/graphql`). */
export const graphqlUri = () => `${config.VIRTUAL_LAB_API_URL}/graphql`;

function isUnanswered(error: unknown): boolean {
  return error instanceof TypeError || (ServerError.is(error) && error.statusCode === 503);
}

function isSafeToResend(operation: ApolloLink.Operation): boolean {
  const definition = getMainDefinition(operation.query);
  if (definition.kind !== 'OperationDefinition' || definition.operation === 'query') return true;
  return Boolean(operation.getContext().headers?.['Idempotency-Key']);
}

export function makeLink(getToken: TokenGetter): ApolloLink {
  return ApolloLink.from([
    idempotencyLink,
    new RetryLink({
      delay: { initial: 300, max: 3_000, jitter: true },
      attempts: {
        max: 3,
        retryIf: (error, operation) => isUnanswered(error) && isSafeToResend(operation),
      },
    }),
    new SetContextLink(async (previous) => {
      const token = await getToken();
      return token ? { headers: { ...previous.headers, Authorization: `Bearer ${token}` } } : {};
    }),
    new HttpLink({ uri: graphqlUri }),
  ]);
}
