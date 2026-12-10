import { LoadingOutlined } from '@ant-design/icons';
import { Elements, useElements, useStripe } from '@stripe/react-stripe-js';
import { Spin } from 'antd';
import { NotificationPlacements } from 'antd/es/notification/interface';
import { useAtomValue } from 'jotai';
import { useSession } from 'next-auth/react';
import { useCallback, useMemo, useRef, useState } from 'react';

import { unwrapPayload } from '@/api/workspace-manager/errors';
import { useAppNotification } from '@/components/notification';
import { BillingSummary } from '@/features/payments/billing-summary';
import { evictSubscription } from '@/features/payments/cache';
import { useBillingQuote, useIntentKeys } from '@/features/payments/hooks';
import PricingToggleCards from '@/features/payments/subscription/pricing-toggle-cards';
import { DefaultCurrency, FlowStepDict, flowAtom } from '@/features/payments/subscription/shared';
import {
  getBackendPaymentErrorDescription,
  getStripeSetupErrorDescription,
  isSetupIntentConsumedError,
} from '@/features/stripe/errors';
import {
  resolvePaymentMethodId,
  useSetupIntent,
  useStripeInstanceQuery,
} from '@/features/stripe/hooks';
import {
  BillingAddressElement,
  BillingCardElement,
  buildStripeFormOptions,
} from '@/features/stripe/payment-elements';
import { messages } from '@/i18n/en/payment';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { Button } from '@/ui/molecules/button';
import { cn } from '@/utils/css-class';

import { useCreateSubscriptionMutation } from './hooks';

import type { StripePaymentElementChangeEvent } from '@stripe/stripe-js';
import type { User } from 'next-auth';
import type { BillingAddressInput } from '@/api/workspace-manager/gql/graphql';

type Props = {
  onPrevious: () => void;
  onSetupIntentRefreshNeeded: () => Promise<void>;
};

const notificationConfig = {
  placement: NotificationPlacements[2],
  key: 'subscription-payment-error',
};

function Form({ onPrevious, onSetupIntentRefreshNeeded }: Props) {
  const { virtualLabId } = useWorkspace();
  const elements = useElements();
  const stripe = useStripe();
  const { data: session } = useSession();
  const { interval, tier } = useAtomValue(flowAtom);
  const [billingAddress, setBillingAddress] = useState<BillingAddressInput | null>(null);
  const [stripeElementsReady, setElementsReady] = useState(false);
  const [isSubscribing, setSubscribing] = useState(false);
  const [saveBillingAddressToProfile, setSaveBillingAddressToProfile] = useState<boolean>(false);
  const [cachedPaymentMethodId, setCachedPaymentMethodId] = useState<string | null>(null);
  const cachedPaymentMethodIdRef = useRef<string | null>(null);
  const { success: successNotify, error: errorNotify } = useAppNotification();
  const [createSubscription, { client }] = useCreateSubscriptionMutation(virtualLabId);
  const subscriptionKeys = useIntentKeys();

  const quotePayload = useMemo(
    () =>
      billingAddress && tier?.code && virtualLabId
        ? {
            interval,
            virtualLabUuid: virtualLabId,
            flow: 'SUBSCRIPTION' as const,
            tier: tier.code,
            currency: DefaultCurrency,
            billingAddress,
          }
        : null,
    [billingAddress, interval, tier, virtualLabId]
  );

  const quote = useBillingQuote(quotePayload);
  const quoteData = quote.data;

  const selectedPrice = useMemo(
    () => tier?.prices.find((price) => price.interval === interval),
    [interval, tier?.prices]
  );

  const billingSummaryFallback = selectedPrice
    ? {
        currency: selectedPrice.currency,
        subtotalMinor: selectedPrice.discountMinor || selectedPrice.amountMinor,
      }
    : null;

  const formLoaded = stripe && elements;
  const disableForm =
    !formLoaded || !stripeElementsReady || isSubscribing || quote.isFetching || !quoteData;

  const user = session?.user as User;
  const currentBillingAddress = billingAddress?.country ? billingAddress : null;

  const disablePaying =
    !stripe ||
    !stripeElementsReady ||
    !elements ||
    !quoteData ||
    !currentBillingAddress ||
    !user ||
    !tier?.code ||
    quote.isFetching ||
    isSubscribing;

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
      if (isSubscribing || !cachedPaymentMethodIdRef.current || event.empty) {
        return;
      }

      clearCachedPaymentMethodId();
      void onSetupIntentRefreshNeeded();
    },
    [clearCachedPaymentMethodId, isSubscribing, onSetupIntentRefreshNeeded]
  );

  const onSubmit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (disablePaying) {
      return;
    }
    setSubscribing(true);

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
      setSubscribing(false);
      return;
    }

    try {
      const { data } = await createSubscription({
        variables: {
          input: {
            quoteUuid: quoteData.uuid,
            paymentMethodId,
            syncBillingAddressToProfile: saveBillingAddressToProfile,
          },
        },
        // one key per quote: "Pay" again after an error never charges twice
        context: { idempotencyKey: subscriptionKeys.keyFor(quoteData.uuid) },
      });
      const { subscription } = unwrapPayload(data?.createSubscription);
      if (saveBillingAddressToProfile) {
        evictSubscription(client.cache, { viewer: ['profile'] });
      }
      // `processing`: Stripe has not answered yet; the plan is read again by the screens
      if (subscription?.status === 'ACTIVE') {
        successNotify({
          message: messages.subscriptionPaymentSuccess,
          description: messages.subscriptionPaymentSuccessDescription,
          ...notificationConfig,
        });
      }
      clearCachedPaymentMethodId();
      subscriptionKeys.reset();
      setSubscribing(false);
    } catch (error) {
      errorNotify({
        message: messages.paymentProcessingErrorTitle,
        description: getBackendPaymentErrorDescription(error, 'subscription'),
        ...notificationConfig,
      });
      setSubscribing(false);
    }
  };

  return (
    <form
      data-testid="subscription-payment-from"
      name="stripe-payment-flow-step"
      className="mx-auto flex h-full min-h-0 w-full flex-col overflow-y-auto secondary-scrollbar px-4 py-6"
      onSubmit={onSubmit}
    >
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-3">
        <PricingToggleCards />
        <BillingSummary
          quote={quote.data ?? null}
          conversion={billingSummaryFallback}
          loading={quote.isFetching}
        />
        <div className="rounded-2xl border border-gray-200 bg-white/5 p-4 text-primary-9">
          <div className="mb-4 font-semibold">Payment method</div>
          <div className="flex flex-col gap-4">
            <BillingAddressElement
              address={billingAddress}
              disabled={isSubscribing}
              framed={false}
              onAddressChange={setBillingAddress}
              onSaveAddressChange={(checked) => setSaveBillingAddressToProfile(Boolean(checked))}
              saveAddress={saveBillingAddressToProfile}
            />
            <BillingCardElement
              disabled={isSubscribing}
              framed={false}
              onChange={handleCardChange}
              onReady={() => setElementsReady(true)}
              paymentElementId="subscription-form"
            />
          </div>
          <div className="mt-5 flex items-center justify-end gap-3">
            <Button
              rounded
              type="button"
              variant="ghost"
              size="lg"
              className={cn(
                'w-max border border-none text-primary-9',
                'shadow-[inset_0_0_0_1px_#fff,0_0_0_1px_rgba(0,0,0,0.04)]',
                'hover:bg-gray-100'
              )}
              disabled={isSubscribing}
              onClick={onPrevious}
            >
              Cancel
            </Button>
            <Button
              rounded
              type="submit"
              variant="default"
              size="lg"
              className={cn('w-max border border-none shadow-2xl text-white', 'hover:bg-primary-8')}
              disabled={disableForm}
            >
              <div className="flex items-center gap-2 px-6">
                Pay
                {isSubscribing && <LoadingOutlined spin />}
              </div>
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}

export default function PaymentForm({ onPrevious }: { onPrevious: () => void }) {
  const { step } = useAtomValue(flowAtom);
  const [elementsKey, setElementsKey] = useState(0);
  const {
    data: setupIntentData,
    isLoading: isSetupIntentLoading,
    refetch: refetchSetupIntent,
  } = useSetupIntent({ enabled: step === FlowStepDict.Pay });
  const stripe = useStripeInstanceQuery({ enabled: step === FlowStepDict.Pay });

  const refreshSetupIntent = useCallback(async () => {
    await refetchSetupIntent();
    setElementsKey((currentKey) => currentKey + 1);
  }, [refetchSetupIntent]);

  if (isSetupIntentLoading || stripe.isLoading) {
    return (
      <div className="flex h-full grow items-center justify-center py-7">
        <Spin size="large" indicator={<LoadingOutlined className="text-white" />} />
      </div>
    );
  }

  if (!setupIntentData?.clientSecret || !stripe.data) {
    return null;
  }

  return (
    <div className="flex h-full min-h-0 grow flex-col">
      <Elements
        key={elementsKey}
        stripe={stripe.data}
        options={buildStripeFormOptions(setupIntentData.clientSecret)}
      >
        <Form onPrevious={onPrevious} onSetupIntentRefreshNeeded={refreshSetupIntent} />
      </Elements>
    </div>
  );
}
