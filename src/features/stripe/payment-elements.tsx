import { LoadingOutlined } from '@ant-design/icons';
import { AddressElement, Elements, PaymentElement, useStripe } from '@stripe/react-stripe-js';
import { useQueries } from '@tanstack/react-query';

import { getCountries, getProfile } from '@/api/workspace-manager/queries/viewer';
import { stripeAppearance, stripeFonts } from '@/features/stripe/style';
import { makeBillingAddressFromStripeEvent } from '@/features/stripe/utils';
import { Checkbox } from '@/ui/molecules/checkbox';
import { workspaceManagerKeys } from '@/ui/use-query-keys/workspace-manager';
import { cn } from '@/utils/css-class';

import type { StripeElementsOptions, StripePaymentElementChangeEvent } from '@stripe/stripe-js';
import type { TBillingAddressInput } from '@/api/workspace-manager/types/schema';

export const buildStripeFormOptions = (clientSecret: string): StripeElementsOptions => ({
  clientSecret,
  fonts: stripeFonts,
  appearance: stripeAppearance,
});

const buildStripeAddressOptions = (): StripeElementsOptions => ({
  fonts: stripeFonts,
  appearance: stripeAppearance,
});

function StripeAddressFields({
  disabled,
  onAddressChange,
}: {
  disabled: boolean;
  onAddressChange: (address: TBillingAddressInput | null) => void;
}) {
  const { countries, profile, isLoading } = useQueries({
    queries: [
      {
        queryKey: workspaceManagerKeys.countries(),
        queryFn: getCountries,
        staleTime: Infinity,
      },
      {
        queryKey: workspaceManagerKeys.profile(),
        queryFn: getProfile,
        staleTime: Infinity,
      },
    ],
    combine: ([countries, profile]) => {
      return {
        countries: countries.data?.map((p) => p.code),
        profile: profile.data,
        isLoading: countries.isLoading || profile.isLoading,
      };
    },
  });

  if (isLoading) {
    return (
      <div className="py-2 flex items-center justify-center w-full bg-red-500">
        <LoadingOutlined spin className="text-lg" />
      </div>
    );
  }

  return (
    <AddressElement
      options={{
        mode: 'billing',
        display: { name: 'split' },
        fields: { phone: 'never' },
        allowedCountries: countries,
        autocomplete: { mode: 'automatic' },
        defaultValues: {
          firstName: profile?.firstName ?? undefined,
          lastName: profile?.lastName ?? undefined,
          address: {
            country: profile?.country ?? 'CH',
            line1: profile?.address?.street,
            line2: '',
            city: profile?.address?.locality,
            postal_code: profile?.address?.postalCode,
            state: profile?.address?.region,
          },
        },
      }}
      onChange={(event) => onAddressChange(makeBillingAddressFromStripeEvent(event))}
      className={cn(disabled && 'pointer-events-none opacity-70')}
    />
  );
}

function IsolatedStripeAddressElement({
  disabled,
  onAddressChange,
}: {
  disabled: boolean;
  onAddressChange: (address: TBillingAddressInput | null) => void;
}) {
  const stripe = useStripe();

  if (!stripe) {
    return null;
  }

  return (
    <Elements stripe={stripe} options={buildStripeAddressOptions()}>
      <StripeAddressFields disabled={disabled} onAddressChange={onAddressChange} />
    </Elements>
  );
}

export function BillingAddressElement({
  address,
  disabled = false,
  framed = true,
  onAddressChange,
  onSaveAddressChange,
  saveAddress,
}: {
  address: TBillingAddressInput | null;
  disabled?: boolean;
  framed?: boolean;
  onAddressChange: (address: TBillingAddressInput | null) => void;
  onSaveAddressChange: (checked: boolean) => void;
  saveAddress: boolean;
}) {
  return (
    <div
      className={cn(
        'text-primary-9',
        framed && 'rounded-lg border border-primary-9/10 bg-primary-9/5 p-4'
      )}
    >
      <IsolatedStripeAddressElement disabled={disabled} onAddressChange={onAddressChange} />
      <div className="mt-4 flex items-center justify-start gap-1.5">
        <Checkbox
          id="save-address-checkbox"
          checked={saveAddress}
          className={cn(
            'text-primary-9! disabled:text-primary-9! shadow-lg size-5 focus:shadow-2xl',
            'data-[state=checked]:bg-primary-9! data-[state=checked]:text-white!'
          )}
          disabled={disabled || !address?.country}
          onCheckedChange={(checked) => onSaveAddressChange(Boolean(checked))}
        />
        <label className="cursor-pointer" htmlFor="save-address-checkbox">
          Use this as my profile address
        </label>
      </div>
    </div>
  );
}

export function BillingCardElement({
  disabled = false,
  framed = true,
  onChange,
  onReady,
  paymentElementId,
}: {
  disabled?: boolean;
  framed?: boolean;
  onChange?: (event: StripePaymentElementChangeEvent) => void;
  onReady: () => void;
  paymentElementId: string;
}) {
  return (
    <div
      className={cn(
        'text-primary-9',
        framed && 'rounded-lg border border-primary-9/10 bg-primary-9/5 p-4',
        disabled && 'pointer-events-none opacity-70'
      )}
    >
      <PaymentElement
        id={paymentElementId}
        onReady={onReady}
        onChange={(event) => onChange?.(event)}
        options={{
          fields: {
            billingDetails: 'never',
          },
          layout: {
            type: 'tabs',
          },
          terms: { card: 'never' },
        }}
      />
    </div>
  );
}
