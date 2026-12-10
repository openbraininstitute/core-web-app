import type { StripeAddressElementChangeEvent } from '@stripe/stripe-js';
import type { User } from 'next-auth';
import type { TBillingAddressInput } from '@/api/workspace-manager/types/schema';

export function makeBillingAddressFromStripeEvent(
  event: StripeAddressElementChangeEvent
): TBillingAddressInput | null {
  if (!event.value.address.country) {
    return null;
  }

  return {
    name: event.value.name,
    line1: event.value.address.line1 || null,
    line2: event.value.address.line2 || null,
    city: event.value.address.city || null,
    state: event.value.address.state || null,
    postalCode: event.value.address.postal_code || null,
    country: event.value.address.country,
  };
}

export function makeStripeBilling(address: TBillingAddressInput, user: User) {
  return {
    email: user.email,
    name: address.name || user.name,
    phone: '',
    address: {
      country: address.country,
      line1: address.line1 || '',
      line2: address.line2 || '',
      city: address.city || '',
      state: address.state || '',
      postal_code: address.postalCode || '',
    },
  };
}

export function formatMinorCurrency(amount: number, currency: string) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency.toUpperCase(),
  }).format(amount / 100);
}
