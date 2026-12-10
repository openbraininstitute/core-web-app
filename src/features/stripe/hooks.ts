import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect } from 'react';

import { CreateSetupIntentDocument } from '@/api/workspace-manager/gql/graphql';
import { useWorkspaceMutation } from '@/api/workspace-manager/hooks';
import { getStripe } from '@/features/stripe/client';
import { confirmStripeSetupPaymentMethod } from '@/features/stripe/confirm-setup';
import { keyBuilder as externalKeyBuilder } from '@/ui/use-query-keys/third-parties';

import type { Stripe, StripeElements } from '@stripe/stripe-js';
import type { User } from 'next-auth';
import type { TBillingAddressInput } from '@/api/workspace-manager/gql/graphql';

export function useSetupIntent({ enabled = true }: { enabled?: boolean } = {}) {
  const [create, { data, loading, called }] = useWorkspaceMutation(CreateSetupIntentDocument);
  const refetch = useCallback(async () => {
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
