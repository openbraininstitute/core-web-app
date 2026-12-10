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

import { BillingFlow, CreditPurchaseStatus } from '@/api/workspace-manager/types/schema';
import { useAppNotification } from '@/components/notification';
import { CreditsAmountInput, useCreditConversionQuery } from '@/features/credits';
import { BillingSummary } from '@/features/payments/billing-summary';
import { useBillingQuoteQuery, useIntentKeys } from '@/features/payments/hooks';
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
import type { TBillingAddressInput } from '@/api/workspace-manager/types/schema';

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
  const purchaseCredits = usePurchaseCreditsMutation();
  const purchaseKeys = useIntentKeys();
  const [billingAddress, setBillingAddress] = useState<TBillingAddressInput | null>(null);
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
            flow: BillingFlow.Standalone,
            credits: debouncedCredits,
            currency: 'chf',
            billingAddress,
          }
        : null,
    [billingAddress, debouncedCredits]
  );

  const quote = useBillingQuoteQuery({
    virtualLabId,
    body: quotePayload,
    enabled: conversionAllowed,
  });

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
    !quote.data ||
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
      const body = {
        quoteUuid: quote.data.uuid,
        paymentMethodId,
        syncBillingAddressToProfile: saveBillingAddressToProfile,
      };
      const purchase = await purchaseCredits.mutateAsync({
        virtualLabId,
        body,
        idempotencyKey: purchaseKeys.keyFor(JSON.stringify(body)),
      });
      if (purchase.status === CreditPurchaseStatus.RequiresAction && purchase.clientSecret) {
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
          .replace('$$price', formatMinorCurrency(quote.data.totalMinor, quote.data.currency)),
        ...notificationConfig,
      });
      clearCachedPaymentMethodId();
      purchaseKeys.reset();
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
