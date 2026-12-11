import { describe, expect, it } from 'vitest';

import { planText } from '@/admin/sections/virtual-lab/helpers';

import type { AdminSubscription } from '@/admin/sections/virtual-lab/api/admin-types';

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
