import { useMutation } from '@apollo/client/react';
import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect } from 'react';

import { CreateSetupIntentDocument } from '@/api/workspace-manager/gql/graphql';
import { getStripe } from '@/features/stripe/client';
import { confirmStripeSetupPaymentMethod } from '@/features/stripe/confirm-setup';
import { keyBuilder as externalKeyBuilder } from '@/ui/use-query-keys/third-parties';

import type { Stripe, StripeElements } from '@stripe/stripe-js';
import type { User } from 'next-auth';
import type { BillingAddressInput } from '@/api/workspace-manager/gql/graphql';

/**
 * A fresh Stripe SetupIntent for the card form, made when `enabled` turns on. `refetch`
 * makes a new one (a used or expired intent cannot save another card).
 */
export function useSetupIntent({ enabled = true }: { enabled?: boolean } = {}) {
  const [create, { data, loading, called }] = useMutation(CreateSetupIntentDocument);
  const refetch = useCallback(async () => {
    // a failed intent leaves `setupIntent` empty: the form is not drawn
    await create({ variables: { input: {} } }).catch(() => undefined);
  }, [create]);

  useEffect(() => {
    if (enabled) void refetch();
  }, [enabled, refetch]);

  return {
    data: data?.createSetupIntent.setupIntent ?? null,
    isLoading: enabled && (!called || loading),
    refetch,
  };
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
  billingAddress: BillingAddressInput;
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
