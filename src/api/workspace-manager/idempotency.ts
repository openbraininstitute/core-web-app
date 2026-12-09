/**
 * `Idempotency-Key` for the mutations the server requires one for (each of their inputs has
 * `clientMutationId`; `idempotency.test.ts` checks this list against the schema).
 *
 * The key is made once per `mutate` call, before any retry, so a retried request carries
 * the same key and the server returns the stored answer instead of charging or moving
 * credits twice. A screen that offers "try again" for the same intent (one quote, one
 * transfer) passes its own key: `context: { idempotencyKey }`.
 *
 * Pattern: Idempotent Receiver with the IETF `Idempotency-Key` header.
 */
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

/** A UUIDv7 (RFC 9562): 48-bit Unix milliseconds, then random bits. Time-ordered, which the
 * server's key index prefers. */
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
