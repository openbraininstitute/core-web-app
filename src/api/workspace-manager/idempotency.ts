import { ApolloLink } from '@apollo/client';
import { getMainDefinition } from '@apollo/client/utilities';

export const IDEMPOTENT_MUTATIONS: ReadonlySet<string> = new Set([
  'assignProjectBudget',
  'reverseProjectBudget',
  'assignSeats',
  'createBillingQuote',
  'createProject',
  'createSetupIntent',
  'createSubscription',
  'createVirtualLab',
  'purchaseCredits',
  'redeemPromotionCode',
]);

/** UUIDv7, RFC 9562. */
export function uuidv7(now: number = Date.now()): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  for (let i = 0; i < 6; i += 1) bytes[i] = Math.floor(now / 2 ** (8 * (5 - i))) & 0xff;
  bytes[6] = (bytes[6] & 0x0f) | 0x70; // version 7
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // RFC 4122 variant
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function needsKey(operation: ApolloLink.Operation): boolean {
  const definition = getMainDefinition(operation.query);
  return (
    definition.kind === 'OperationDefinition' &&
    definition.operation === 'mutation' &&
    definition.selectionSet.selections.some(
      (selection) => selection.kind === 'Field' && IDEMPOTENT_MUTATIONS.has(selection.name.value)
    )
  );
}

export const idempotencyLink = new ApolloLink((operation, forward) => {
  if (needsKey(operation)) {
    const { headers, idempotencyKey } = operation.getContext();
    operation.setContext({
      headers: { ...headers, 'Idempotency-Key': idempotencyKey ?? uuidv7() },
    });
  }
  return forward(operation);
});
