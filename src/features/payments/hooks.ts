import { useMutation } from '@apollo/client/react';
import { useEffect, useState } from 'react';

import { unwrapPayload } from '@/api/workspace-manager/errors';
import { CreateBillingQuoteDocument } from '@/api/workspace-manager/gql/graphql';
import { uuidv7 } from '@/api/workspace-manager/idempotency';

import type {
  CreateBillingQuoteInput,
  CreateBillingQuoteMutation,
} from '@/api/workspace-manager/gql/graphql';

export type BillingQuote = NonNullable<CreateBillingQuoteMutation['createBillingQuote']['quote']>;

/**
 * Prices `input` each time it changes (a quote is a mutation: it is stored on the server and
 * expires). Only the answer for the latest input is kept; a failed quote leaves none, so the
 * form cannot pay.
 */
export function useBillingQuote(input: CreateBillingQuoteInput | null) {
  const [createQuote] = useMutation(CreateBillingQuoteDocument);
  const [state, setState] = useState<{ quote: BillingQuote | null; fetching: boolean }>({
    quote: null,
    fetching: false,
  });
  const inputKey = input ? JSON.stringify(input) : null;

  // biome-ignore lint/correctness/useExhaustiveDependencies: `inputKey` stands for `input`
  useEffect(() => {
    if (!input) {
      setState({ quote: null, fetching: false });
      return;
    }
    let current = true;
    setState({ quote: null, fetching: true });
    createQuote({ variables: { input } })
      .then(({ data }) => unwrapPayload(data?.createBillingQuote).quote)
      .catch(() => null)
      .then((quote) => {
        if (current) setState({ quote, fetching: false });
      });
    return () => {
      current = false;
    };
  }, [inputKey, createQuote]);

  return { data: state.quote, isFetching: state.fetching };
}

/**
 * One `Idempotency-Key` per intent (one quote, one transfer): asking again for the same
 * intent, e.g. "Pay" after a network error, sends the same key, so the server answers the
 * stored result instead of charging or moving credits twice. `reset` after a success, so
 * the same intent made again on purpose is a new one.
 */
export function makeIntentKeys(newKey: () => string = uuidv7) {
  let current: { intent: string; key: string } | null = null;
  return {
    keyFor(intent: string): string {
      if (current?.intent !== intent) current = { intent, key: newKey() };
      return current.key;
    },
    reset() {
      current = null;
    },
  };
}

export function useIntentKeys() {
  const [keys] = useState(() => makeIntentKeys());
  return keys;
}
