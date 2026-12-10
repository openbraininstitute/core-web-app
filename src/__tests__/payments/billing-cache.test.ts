import { InMemoryCache } from '@apollo/client';
import { describe, expect, it, vi } from 'vitest';

import { typePolicies } from '@/api/workspace-manager/cache';
import { PayloadError } from '@/api/workspace-manager/errors';
import { evictBalances, evictSubscription } from '@/features/payments/cache';
import { makeIntentKeys } from '@/features/payments/hooks';
import { getBackendPaymentErrorDescription } from '@/features/stripe/errors';
import { messages } from '@/i18n/en/payment';

describe('makeIntentKeys', () => {
  it('keeps one key per intent until reset', () => {
    const newKey = vi
      .fn()
      .mockReturnValueOnce('k1')
      .mockReturnValueOnce('k2')
      .mockReturnValue('k3');
    const keys = makeIntentKeys(newKey);
    expect(keys.keyFor('quote-a')).toBe('k1');
    expect(keys.keyFor('quote-a')).toBe('k1'); // retry after an error: same key
    expect(keys.keyFor('quote-b')).toBe('k2'); // another intent: new key
    keys.reset();
    expect(keys.keyFor('quote-b')).toBe('k3'); // same intent again on purpose: new key
  });
});

function seed() {
  const cache = new InMemoryCache({ typePolicies });
  cache.restore({
    ROOT_QUERY: {
      __typename: 'Query',
      viewer: { __ref: 'Viewer:{}' },
      'virtualLab({"uuid":"lab"})': { __ref: 'VirtualLab:{"uuid":"lab"}' },
      'project({"uuid":"p1"})': { __ref: 'Project:{"uuid":"p1"}' },
    },
    'Viewer:{}': {
      __typename: 'Viewer',
      uuid: 'me',
      activeSubscription: { __ref: 'Subscription:{"uuid":"s1"}' },
      profile: null,
    },
    'Subscription:{"uuid":"s1"}': { __typename: 'Subscription', uuid: 's1' },
    'VirtualLab:{"uuid":"lab"}': {
      __typename: 'VirtualLab',
      uuid: 'lab',
      name: 'Lab',
      balance: { __typename: 'Balance', balance: '10' },
      subscription: { __ref: 'Subscription:{"uuid":"s1"}' },
    },
    'Project:{"uuid":"p1"}': {
      __typename: 'Project',
      uuid: 'p1',
      balance: { __typename: 'Balance', balance: '5' },
    },
  });
  return cache;
}

describe('billing cache evictions', () => {
  it('drops the lab and project balances, keeps the rest', () => {
    const cache = seed();
    evictBalances(cache, { virtualLabUuid: 'lab', projectUuids: ['p1'] });
    const data = cache.extract() as Record<string, Record<string, unknown>>;
    expect(data['VirtualLab:{"uuid":"lab"}']).not.toHaveProperty('balance');
    expect(data['VirtualLab:{"uuid":"lab"}']?.name).toBe('Lab');
    expect(data['Project:{"uuid":"p1"}']).not.toHaveProperty('balance');
  });

  it('drops the caller plan and the lab plan', () => {
    const cache = seed();
    evictSubscription(cache, { virtualLabUuid: 'lab', viewer: ['activeSubscription'] });
    const data = cache.extract() as Record<string, Record<string, unknown>>;
    expect(data['Viewer:{}']).not.toHaveProperty('activeSubscription');
    expect(data['Viewer:{}']).toHaveProperty('profile');
    expect(data['VirtualLab:{"uuid":"lab"}']).not.toHaveProperty('subscription');
  });
});

describe('getBackendPaymentErrorDescription', () => {
  it('maps known codes per flow and falls back to the server text', () => {
    const mismatch = new PayloadError([{ code: 'CARD_COUNTRY_MISMATCH', message: 'x' }]);
    expect(getBackendPaymentErrorDescription(mismatch)).toBe(
      messages.paymentProcessingErrorBillingCountryMismatch
    );
    const active = new PayloadError([{ code: 'SUBSCRIPTION_ALREADY_ACTIVE', message: 'x' }]);
    expect(getBackendPaymentErrorDescription(active, 'subscription')).toBe(
      messages.subscriptionPaymentErrorEntityAlreadyExists
    );
    const declined = new PayloadError([{ code: 'PAYMENT_DECLINED', message: 'Card declined' }]);
    expect(getBackendPaymentErrorDescription(declined)).toBe('Card declined');
  });
});
