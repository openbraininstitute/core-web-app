import { describe, expect, it } from 'vitest';

import { currentDiscount, currentDiscountText } from '@/admin/sections/accounting/helpers';

import type { TDiscount } from '@/admin/sections/accounting/types';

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
