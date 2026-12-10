import { ApolloLink, HttpLink } from '@apollo/client';
import { ServerError } from '@apollo/client/errors';
import { SetContextLink } from '@apollo/client/link/context';
import { RetryLink } from '@apollo/client/link/retry';
import { getMainDefinition } from '@apollo/client/utilities';

import { idempotencyLink } from '@/api/workspace-manager/idempotency';
import { config } from '@/config';

export type TTokenGetter = () => Promise<string | null | undefined> | string | null | undefined;

export const graphqlUri = () => `${config.VIRTUAL_LAB_API_URL}/graphql`;

function isUnanswered(error: unknown): boolean {
  return error instanceof TypeError || (ServerError.is(error) && error.statusCode === 503);
}

function isSafeToResend(operation: ApolloLink.Operation): boolean {
  const definition = getMainDefinition(operation.query);
  if (definition.kind !== 'OperationDefinition' || definition.operation === 'query') return true;
  return Boolean(operation.getContext().headers?.['Idempotency-Key']);
}

export function makeLink(getToken: TTokenGetter): ApolloLink {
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
