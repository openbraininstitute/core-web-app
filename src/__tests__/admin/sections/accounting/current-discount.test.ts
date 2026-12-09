import { describe, expect, it } from 'vitest';

import { currentDiscount, currentDiscountText } from '@/admin/sections/accounting/helpers';
import { planText } from '@/admin/sections/virtual-lab/helpers';

import type { TDiscount } from '@/admin/sections/accounting/types';
import type { AdminSubscription } from '@/admin/sections/virtual-lab/api/admin-types';

const NOW = new Date('2026-12-09T12:00:00Z');

const discount = (id: number, from: string, to: string | null, value = '0.5'): TDiscount => ({
  id,
  vlab_id: 'lab-1',
  discount: value,
  valid_from: from,
  valid_to: to,
});

describe('currentDiscount', () => {
  it('picks the discount in its dates that started last', () => {
    const discounts = [
      discount(1, '2026-01-01T00:00:00Z', null, '0.1'),
      discount(2, '2026-11-01T00:00:00Z', '2027-11-01T00:00:00Z', '0.5'),
      discount(3, '2027-01-01T00:00:00Z', null, '0.9'),
      discount(4, '2025-01-01T00:00:00Z', '2025-06-01T00:00:00Z', '0.7'),
    ];
    expect(currentDiscount(discounts, NOW)?.id).toBe(2);
  });

  it('has none when nothing applies today', () => {
    expect(
      currentDiscount([discount(4, '2025-01-01T00:00:00Z', '2025-06-01T00:00:00Z')], NOW)
    ).toBeNull();
    expect(currentDiscountText(null)).toBe('None');
  });

  it('says how much and until when', () => {
    expect(currentDiscountText(discount(1, '2026-01-01T00:00:00Z', null))).toBe('50%, no end date');
    expect(
      currentDiscountText(discount(2, '2026-11-01T00:00:00Z', '2027-11-01T00:00:00Z'))
    ).toMatch(/^50% until /);
  });
});

describe('planText', () => {
  const subscription = (over: Partial<AdminSubscription>): AdminSubscription => ({
    id: 's1',
    status: 'active',
    current_period_start: '2026-11-01T00:00:00Z',
    current_period_end: '2027-11-01T00:00:00Z',
    type: 'PAID',
    user_id: 'user-1',
    virtual_lab_id: 'lab-1',
    tier: 'PRO',
    ...over,
  });

  it('names the active plan and when its period ends', () => {
    expect(
      planText([subscription({ status: 'canceled', tier: 'PREMIUM' }), subscription({})])
    ).toMatch(/^Pro, current period ends /);
  });

  it('gives a free plan no end, as the API stores it in year 9999', () => {
    expect(
      planText([subscription({ tier: 'FREE', current_period_end: '9999-12-31T00:00:00Z' })])
    ).toBe('Free');
  });

  it('says so when no plan is active', () => {
    expect(planText([subscription({ status: 'canceled' })])).toBe('No active plan');
  });
});
