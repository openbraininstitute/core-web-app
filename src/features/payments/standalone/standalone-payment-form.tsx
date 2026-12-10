'use client';

import { useElements, useStripe } from '@stripe/react-stripe-js';
import { NotificationPlacements } from 'antd/es/notification/interface';
import { useSession } from 'next-auth/react';
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';

import { unwrapPayload } from '@/api/workspace-manager/errors';
import { useAppNotification } from '@/components/notification';
import { CreditsAmountInput, useCreditConversionQuery } from '@/features/credits';
import { BillingSummary } from '@/features/payments/billing-summary';
import { evictBalances, evictSubscription } from '@/features/payments/cache';
import { useBillingQuote, useIntentKeys } from '@/features/payments/hooks';
import { usePurchaseCreditsMutation } from '@/features/payments/standalone/hooks';
import { StandalonePaymentMethodSection } from '@/features/payments/standalone/payment-method-section';
import {
  getBackendPaymentErrorDescription,
  getStripeSetupErrorDescription,
  isSetupIntentConsumedError,
} from '@/features/stripe/errors';
import { resolvePaymentMethodId } from '@/features/stripe/hooks';
import { formatMinorCurrency } from '@/features/stripe/utils';
import { messages } from '@/i18n/en/payment';

import type { StripePaymentElementChangeEvent } from '@stripe/stripe-js';
import type { User } from 'next-auth';
import type { BillingAddressInput } from '@/api/workspace-manager/gql/graphql';

const MAX_CONVERSIONS_PER_TRANSACTION = 10;

const notificationConfig = {
  placement: NotificationPlacements[2],
  key: 'standalone-payment-error',
};

export function StandalonePaymentForm({
  virtualLabId,
  onCancel,
  onSetupIntentRefreshNeeded,
}: {
  virtualLabId: string;
  onCancel: () => void;
  onSetupIntentRefreshNeeded: () => Promise<void>;
}) {
  const elements = useElements();
  const stripe = useStripe();
  const { data: session } = useSession();
  const { success: successNotify, error: errorNotify } = useAppNotification();
  const [purchaseCredits, { client }] = usePurchaseCreditsMutation();
  const purchaseKeys = useIntentKeys();
  const [billingAddress, setBillingAddress] = useState<BillingAddressInput | null>(null);
  const [credits, setCredits] = useState<number | undefined>(undefined);
  const [isPaying, setIsPaying] = useState(false);
  const [saveBillingAddressToProfile, setSaveBillingAddressToProfile] = useState<boolean>(false);
  const [stripeElementsReady, setStripeElementsReady] = useState(false);
  const [cachedPaymentMethodId, setCachedPaymentMethodId] = useState<string | null>(null);
  const cachedPaymentMethodIdRef = useRef<string | null>(null);
  const [conversionKeys, addConversionKey] = useReducer((keys: Set<string>, key: string) => {
    if (keys.has(key)) {
      return keys;
    }
    const nextKeys = new Set(keys);
    nextKeys.add(key);
    return nextKeys;
  }, new Set<string>());

  const debouncedCredits = useDeferredValue(credits);
  const conversionKey = debouncedCredits && debouncedCredits > 0 ? `${debouncedCredits}:chf` : null;
  const conversionAllowed =
    Boolean(conversionKey) &&
    (conversionKeys.has(conversionKey as string) ||
      conversionKeys.size < MAX_CONVERSIONS_PER_TRANSACTION);

  useEffect(() => {
    if (conversionKey && conversionAllowed && !conversionKeys.has(conversionKey)) {
      addConversionKey(conversionKey);
    }
  }, [conversionAllowed, conversionKey, conversionKeys]);

  const conversionPayload = debouncedCredits
    ? {
        credits: debouncedCredits,
        currency: 'chf',
      }
    : null;

  const conversion = useCreditConversionQuery({
    payload: conversionPayload,
    enabled: conversionAllowed,
  });

  const quotePayload = useMemo(
    () =>
      billingAddress?.country && debouncedCredits
        ? {
            flow: 'STANDALONE' as const,
            virtualLabUuid: virtualLabId,
            credits: debouncedCredits,
            currency: 'chf',
            billingAddress,
          }
        : null,
    [billingAddress, debouncedCredits, virtualLabId]
  );

  const quote = useBillingQuote(conversionAllowed ? quotePayload : null);
  const quoteData = quote.data;

  const conversionText = conversion.data
    ? formatMinorCurrency(conversion.data.subtotalMinor, conversion.data.currency)
    : '0.00 CHF';

  const savingsText = conversion.data?.discountPct
    ? `You saved ${conversion.data.discountPct}%`
    : undefined;

  const limitReached = Boolean(conversionKey) && !conversionAllowed;
  const currentBillingAddress = billingAddress?.country ? billingAddress : null;
  const user = session?.user as User;
  const creditsError = !credits ? messages.creditsAmountRequired : undefined;

  const disablePaying =
    !stripe ||
    !stripeElementsReady ||
    !elements ||
    !quoteData ||
    !credits ||
    !currentBillingAddress ||
    !user ||
    quote.isFetching ||
    isPaying;

  const cachePaymentMethodId = useCallback((paymentMethodId: string) => {
    cachedPaymentMethodIdRef.current = paymentMethodId;
    setCachedPaymentMethodId(paymentMethodId);
  }, []);

  const clearCachedPaymentMethodId = useCallback(() => {
    cachedPaymentMethodIdRef.current = null;
    setCachedPaymentMethodId(null);
  }, []);

  const handleCardChange = useCallback(
    (event: StripePaymentElementChangeEvent) => {
      if (isPaying || !cachedPaymentMethodIdRef.current || event.empty) {
        return;
      }

      clearCachedPaymentMethodId();
      void onSetupIntentRefreshNeeded();
    },
    [clearCachedPaymentMethodId, isPaying, onSetupIntentRefreshNeeded]
  );

  const onPay = async () => {
    if (disablePaying) return;
    setIsPaying(true);

    let paymentMethodId: string;
    try {
      paymentMethodId = await resolvePaymentMethodId({
        billingAddress: currentBillingAddress,
        cachedPaymentMethodId,
        elements,
        returnUrl: window.location.href,
        stripe,
        user,
      });
      cachePaymentMethodId(paymentMethodId);
    } catch (error) {
      if (isSetupIntentConsumedError(error)) {
        clearCachedPaymentMethodId();
        await onSetupIntentRefreshNeeded();
      }

      errorNotify({
        message: messages.paymentProcessingErrorTitle,
        description: getStripeSetupErrorDescription(error),
        ...notificationConfig,
      });
      setIsPaying(false);
      return;
    }

    try {
      const { data } = await purchaseCredits({
        variables: {
          input: {
            virtualLabUuid: virtualLabId,
            quoteUuid: quoteData.uuid,
            paymentMethodId,
            syncBillingAddressToProfile: saveBillingAddressToProfile,
          },
        },
        // one key per quote: "Pay" again after an error never charges twice
        context: { idempotencyKey: purchaseKeys.keyFor(quoteData.uuid) },
      });
      const { purchase } = unwrapPayload(data?.purchaseCredits);
      if (purchase?.status === 'REQUIRES_ACTION' && purchase.clientSecret) {
        // 3-D Secure: the card's bank asks the user to confirm in the browser
        const { error } = await stripe.handleNextAction({ clientSecret: purchase.clientSecret });
        if (error) {
          errorNotify({
            message: messages.paymentProcessingErrorTitle,
            description: error.message ?? messages.paymentProcessingErrorFallback,
            ...notificationConfig,
          });
          setIsPaying(false);
          return;
        }
      }
      successNotify({
        message: messages.paymentSuccess
          .replace('$$credits', credits.toString())
          .replace('$$price', formatMinorCurrency(quoteData.totalMinor, quoteData.currency)),
        ...notificationConfig,
      });
      clearCachedPaymentMethodId();
      purchaseKeys.reset();
      if (saveBillingAddressToProfile) evictSubscription(client.cache, { viewer: ['profile'] });
      evictSubscription(client.cache, { viewer: ['payments'] });
      // accounting adds the credits a moment after the payment: read the balance again then
      window.setTimeout(() => evictBalances(client.cache, { virtualLabUuid: virtualLabId }), 1_000);
      onCancel();
      setIsPaying(false);
    } catch (error) {
      errorNotify({
        message: messages.paymentProcessingErrorTitle,
        description: getBackendPaymentErrorDescription(error, 'standalone'),
        ...notificationConfig,
      });
      setIsPaying(false);
    }
  };

  return (
    <div className="flex w-full flex-col gap-6">
      <CreditsAmountInput
        hint={limitReached ? 'Calculation of order full amount limit reached' : conversionText}
        savingsHint={limitReached ? undefined : savingsText}
        value={credits}
        disabled={isPaying}
        error={creditsError}
        loadingHint={conversion.isFetching}
        onValueChange={setCredits}
      />
      <BillingSummary
        quote={quote.data ?? null}
        conversion={conversion.data ?? null}
        loading={quote.isFetching}
      />
      <StandalonePaymentMethodSection
        billingAddress={billingAddress}
        disabled={isPaying}
        onBillingAddressChange={setBillingAddress}
        onCancel={onCancel}
        onCardChange={handleCardChange}
        onPay={onPay}
        onPaymentReady={() => setStripeElementsReady(true)}
        onSaveBillingAddressChange={setSaveBillingAddressToProfile}
        payDisabled={disablePaying}
        saveBillingAddress={Boolean(saveBillingAddressToProfile)}
        submitting={isPaying}
      />
    </div>
  );
}
