import { errorMessage, PayloadError } from '@/api/workspace-manager/errors';
import { StripeSetupConfirmationError } from '@/features/stripe/confirm-setup';
import { messages } from '@/i18n/en/payment';

import type { ErrorCode } from '@/api/workspace-manager/gql/graphql';

export function isSetupIntentConsumedError(error: unknown): boolean {
  if (!(error instanceof StripeSetupConfirmationError)) {
    return false;
  }

  if (error.reason === 'missing_payment_method') {
    return true;
  }

  if (error.reason !== 'stripe_error' || !error.message) {
    return false;
  }

  const message = error.message.toLowerCase();

  return (
    message.includes('already succeeded') ||
    message.includes('already been confirmed') ||
    message.includes('invalid status') ||
    message.includes('unexpected_state')
  );
}

export function getStripeSetupErrorDescription(error: unknown): string {
  if (error instanceof StripeSetupConfirmationError && error.reason === 'missing_payment_method') {
    return messages.paymentMethodSaveError;
  }

  if (isSetupIntentConsumedError(error)) {
    return messages.setupIntentSessionExpired;
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return messages.paymentProcessingErrorFallback;
}

const PAYMENT_MESSAGES: Record<
  'standalone' | 'subscription',
  Partial<Record<ErrorCode, string>>
> = {
  standalone: {
    CARD_COUNTRY_MISMATCH: messages.paymentProcessingErrorBillingCountryMismatch,
    PAYMENT_REJECTED: messages.paymentProcessingErrorEntityNotCreated,
    QUOTE_NOT_FOUND: messages.paymentProcessingErrorEntityNotFound,
    QUOTE_EXPIRED: messages.paymentProcessingErrorEntityNotFound,
  },
  subscription: {
    CARD_COUNTRY_MISMATCH: messages.paymentProcessingErrorBillingCountryMismatch,
    SUBSCRIPTION_ALREADY_ACTIVE: messages.subscriptionPaymentErrorEntityAlreadyExists,
    PAYMENT_REJECTED: messages.subscriptionPaymentErrorEntityNotCreated,
    QUOTE_NOT_FOUND: messages.subscriptionPaymentErrorEntityNotFound,
    QUOTE_EXPIRED: messages.subscriptionPaymentErrorEntityNotFound,
    TIER_NOT_FOUND: messages.subscriptionPaymentErrorEntityNotFound,
  },
};

/** The text for a failed purchase or subscription: ours for known codes, else the server's. */
export function getBackendPaymentErrorDescription(
  error: unknown,
  flow: 'standalone' | 'subscription' = 'standalone'
): string {
  const known = error instanceof PayloadError ? PAYMENT_MESSAGES[flow][error.code] : undefined;
  return known ?? errorMessage(error);
}
