import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';

import { createSetupIntent } from '@/api/workspace-manager/queries/billing';
import { idempotencyKey } from '@/api/workspace-manager/utils';
import { getStripe } from '@/features/stripe/client';
import { confirmStripeSetupPaymentMethod } from '@/features/stripe/confirm-setup';
import { keyBuilder as externalKeyBuilder } from '@/ui/use-query-keys/third-parties';
import { workspaceManagerKeys } from '@/ui/use-query-keys/workspace-manager';

import type { Stripe, StripeElements } from '@stripe/stripe-js';
import type { User } from 'next-auth';
import type { TBillingAddressInput } from '@/api/workspace-manager/types/schema';

function setupIntentOptions(key: string) {
  return {
    queryKey: workspaceManagerKeys.setupIntent(key),
    queryFn: () => createSetupIntent({ idempotencyKey: key }),
    staleTime: Infinity,
  };
}

/** One SetupIntent per mount; `refetch` makes a new one (new Idempotency-Key) once the old is used. */
export function useSetupIntentQuery({ enabled = true }: { enabled?: boolean } = {}) {
  const queryClient = useQueryClient();
  const [key, setKey] = useState(idempotencyKey);
  const query = useQuery({ ...setupIntentOptions(key), enabled });

  const refetch = useCallback(async () => {
    const next = idempotencyKey();
    await queryClient.fetchQuery(setupIntentOptions(next)).catch(() => undefined);
    setKey(next);
  }, [queryClient]);

  return { data: query.data, isLoading: query.isLoading, refetch };
}

export function useStripeInstanceQuery({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: externalKeyBuilder.stripeInstance(),
    queryFn: getStripe,
    enabled,
  });
}

export async function resolvePaymentMethodId({
  billingAddress,
  cachedPaymentMethodId,
  elements,
  returnUrl,
  stripe,
  user,
}: {
  billingAddress: TBillingAddressInput;
  cachedPaymentMethodId: string | null;
  elements: StripeElements;
  returnUrl: string;
  stripe: Stripe;
  user: User;
}): Promise<string> {
  if (cachedPaymentMethodId) {
    return cachedPaymentMethodId;
  }

  return confirmStripeSetupPaymentMethod({
    billingAddress,
    elements,
    returnUrl,
    stripe,
    user,
  });
}
