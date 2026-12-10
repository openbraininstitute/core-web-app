import { useEffect, useState } from 'react';

import { unwrapPayload } from '@/api/workspace-manager/errors';
import { CreateBillingQuoteDocument } from '@/api/workspace-manager/gql/graphql';
import { useWorkspaceMutation } from '@/api/workspace-manager/hooks';
import { uuidv7 } from '@/api/workspace-manager/idempotency';

import type {
  TCreateBillingQuoteInput,
  TCreateBillingQuoteMutation,
} from '@/api/workspace-manager/gql/graphql';

export type TBillingQuote = NonNullable<TCreateBillingQuoteMutation['createBillingQuote']['quote']>;

export function useBillingQuote(input: TCreateBillingQuoteInput | null) {
  const [createQuote] = useWorkspaceMutation(CreateBillingQuoteDocument);
  const [state, setState] = useState<{ quote: TBillingQuote | null; fetching: boolean }>({
    quote: null,
    fetching: false,
  });
  const inputKey = input ? JSON.stringify(input) : null;

  useEffect(() => {
    if (!inputKey) {
      setState({ quote: null, fetching: false });
      return;
    }
    let current = true;
    setState({ quote: null, fetching: true });
    const variables = { input: JSON.parse(inputKey) as TCreateBillingQuoteInput };
    createQuote({ variables })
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
