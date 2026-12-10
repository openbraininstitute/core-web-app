import { idempotencyHeaders, labHeaders, workspaceManagerApi } from '@/api/workspace-manager/utils';

import type {
  TBillingQuote,
  TCancelSubscriptionBody,
  TCancelSubscriptionPayload,
  TCreateBillingQuoteBody,
  TCreateSubscriptionBody,
  TCreateSubscriptionPayload,
  TCreditConversion,
  TCreditPurchase,
  TPaymentKind,
  TPaymentPage,
  TPurchaseCreditsBody,
  TRedeemPromotionCodeBody,
  TRedeemPromotionCodePayload,
  TSetupIntent,
  TSubscription,
  TTier,
} from '@/api/workspace-manager/types/schema';

/** Price an amount of credits in a currency, before tax. */
export async function getCreditConversion({
  credits,
  currency,
}: {
  credits: number;
  currency: string;
}) {
  const api = await workspaceManagerApi();
  return api.get<TCreditConversion>('/billing/credit-conversion', {
    queryParams: { credits, currency },
  });
}

/** Price a credit purchase or a subscription, tax included. */
export async function createBillingQuote({
  virtualLabId,
  body,
  idempotencyKey,
}: {
  virtualLabId: string;
  body: TCreateBillingQuoteBody;
  idempotencyKey: string;
}) {
  const api = await workspaceManagerApi();
  return api.post<TBillingQuote>('/billing/quote', {
    headers: {
      ...labHeaders(virtualLabId),
      ...idempotencyHeaders(idempotencyKey),
      'content-type': 'application/json',
    },
    body,
  });
}

/** List the caller's payments, newest first. Send virtual-lab-id to filter by lab. */
export async function getMyPayments({
  virtualLabId,
  kind,
  offset,
  limit,
}: {
  virtualLabId?: string;
  kind?: TPaymentKind | null;
  offset?: number;
  limit?: number;
}) {
  const api = await workspaceManagerApi();
  return api.get<TPaymentPage>('/me/payment', {
    headers: virtualLabId ? labHeaders(virtualLabId) : {},
    queryParams: { kind, offset, limit },
  });
}

/** Get the caller's active subscription. 404 when they have none. */
export async function getMySubscription() {
  const api = await workspaceManagerApi();
  return api.get<TSubscription>('/me/subscription');
}

/** Create a Stripe SetupIntent so the browser can save a card. */
export async function createSetupIntent({ idempotencyKey }: { idempotencyKey: string }) {
  const api = await workspaceManagerApi();
  return api.post<TSetupIntent>('/payment/setup-intent', {
    headers: { ...idempotencyHeaders(idempotencyKey) },
  });
}

/** Redeem a promotion code for a lab. */
export async function redeemPromotionCode({
  virtualLabId,
  body,
  idempotencyKey,
}: {
  virtualLabId: string;
  body: TRedeemPromotionCodeBody;
  idempotencyKey: string;
}) {
  const api = await workspaceManagerApi();
  return api.post<TRedeemPromotionCodePayload>('/promotion-code:redeem', {
    headers: {
      ...labHeaders(virtualLabId),
      ...idempotencyHeaders(idempotencyKey),
      'content-type': 'application/json',
    },
    body,
  });
}

/** Subscribe to the tier of a quote. */
export async function createSubscription({
  body,
  idempotencyKey,
}: {
  body: TCreateSubscriptionBody;
  idempotencyKey: string;
}) {
  const api = await workspaceManagerApi();
  return api.post<TCreateSubscriptionPayload>('/subscription', {
    headers: { ...idempotencyHeaders(idempotencyKey), 'content-type': 'application/json' },
    body,
  });
}

/** Cancel a subscription at the end of its period. */
export async function cancelSubscription({
  subscriptionId,
  body,
}: {
  subscriptionId: string;
  body?: TCancelSubscriptionBody;
}) {
  const api = await workspaceManagerApi();
  return api.post<TCancelSubscriptionPayload>(`/subscription/${subscriptionId}:cancel`, {
    headers: { 'content-type': 'application/json' },
    body,
  });
}

/** List the active tiers with their prices, FREE first. */
export async function getTiers() {
  const api = await workspaceManagerApi();
  return api.get<TTier[]>('/tier');
}

/** Buy the credits of a quote with a saved card. */
export async function purchaseCredits({
  virtualLabId,
  body,
  idempotencyKey,
}: {
  virtualLabId: string;
  body: TPurchaseCreditsBody;
  idempotencyKey: string;
}) {
  const api = await workspaceManagerApi();
  return api.post<TCreditPurchase>('/virtual-lab/credit-purchase', {
    headers: {
      ...labHeaders(virtualLabId),
      ...idempotencyHeaders(idempotencyKey),
      'content-type': 'application/json',
    },
    body,
  });
}
