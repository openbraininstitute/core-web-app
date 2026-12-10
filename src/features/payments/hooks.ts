import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { createBillingQuote } from '@/api/workspace-manager/queries/billing';
import { idempotencyKey } from '@/api/workspace-manager/utils';
import { workspaceManagerKeys } from '@/ui/use-query-keys/workspace-manager';

import type { TCreateBillingQuoteBody } from '@/api/workspace-manager/types/schema';

/** One Idempotency-Key per intent: the same intent gets the same key until `reset()`. */
export function makeIntentKeys(newKey: () => string = idempotencyKey) {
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

export function useBillingQuoteQuery({
  enabled = true,
  virtualLabId,
  body,
}: {
  enabled?: boolean;
  virtualLabId: string | undefined;
  body: TCreateBillingQuoteBody | null;
}) {
  const keys = useIntentKeys();
  const params = virtualLabId && body ? { virtualLabId, body } : null;
  return useQuery({
    queryKey: workspaceManagerKeys.billingQuote(params ?? {}),
    queryFn: () =>
      createBillingQuote({
        // biome-ignore lint/style/noNonNullAssertion: queryFn only runs when params is present
        ...params!,
        idempotencyKey: keys.keyFor(JSON.stringify(params)),
      }),
    enabled: enabled && Boolean(params),
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  });
}
