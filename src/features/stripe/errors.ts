import { errorMessage, problemCode } from '@/api/workspace-manager/errors';
import { ErrorCode } from '@/api/workspace-manager/types/schema';
import { StripeSetupConfirmationError } from '@/features/stripe/confirm-setup';
import { messages } from '@/i18n/en/payment';

import type { TErrorCode } from '@/api/workspace-manager/types/schema';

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
  Partial<Record<TErrorCode, string>>
> = {
  standalone: {
    [ErrorCode.CardCountryMismatch]: messages.paymentProcessingErrorBillingCountryMismatch,
    [ErrorCode.PaymentRejected]: messages.paymentProcessingErrorEntityNotCreated,
    [ErrorCode.QuoteNotFound]: messages.paymentProcessingErrorEntityNotFound,
    [ErrorCode.QuoteExpired]: messages.paymentProcessingErrorEntityNotFound,
  },
  subscription: {
    [ErrorCode.CardCountryMismatch]: messages.paymentProcessingErrorBillingCountryMismatch,
    [ErrorCode.SubscriptionAlreadyActive]: messages.subscriptionPaymentErrorEntityAlreadyExists,
    [ErrorCode.PaymentRejected]: messages.subscriptionPaymentErrorEntityNotCreated,
    [ErrorCode.QuoteNotFound]: messages.subscriptionPaymentErrorEntityNotFound,
    [ErrorCode.QuoteExpired]: messages.subscriptionPaymentErrorEntityNotFound,
    [ErrorCode.TierNotFound]: messages.subscriptionPaymentErrorEntityNotFound,
  },
};

export function getBackendPaymentErrorDescription(
  error: unknown,
  flow: 'standalone' | 'subscription' = 'standalone'
): string {
  const code = problemCode(error);
  const known = code ? PAYMENT_MESSAGES[flow][code] : undefined;
  return known ?? errorMessage(error, messages.paymentProcessingError);
}
