import { describe, expect, it } from 'vitest';

import { fieldLimit, traceLimit } from '@/features/lfp-viewer/colour-scale';

import type { TLfpField } from '@/features/lfp-viewer/summary';

function minMaxField(pairs: number, low: number, high: number): TLfpField {
  const data = new Int16Array(pairs * 2);
  for (let i = 0; i < pairs; i++) {
    data[i * 2] = low;
    data[i * 2 + 1] = high;
  }
  return { contacts: 1, bins: pairs, binMs: 1, start: 0, kind: 'min_max', data, scale: 0.5 };
}

describe('fieldLimit', () => {
  // These give even strides before they are made odd.
  it.each([250_000, 700_000])('reads both ends of %i min/max bins', (pairs) => {
    expect(fieldLimit(minMaxField(pairs, -100, 3000))).toBe(1500);
    expect(fieldLimit(minMaxField(pairs, -3000, 100))).toBe(1500);
  });

  it("takes the typical contact's peak, so the few far louder saturate", () => {
    const contacts = 100;
    const bins = 50;
    const data = new Int16Array(contacts * bins);
    for (let c = 0; c < contacts; c++) {
      const peak = c < 3 ? 3000 : 100 + c;
      for (let b = 0; b < bins; b++) data[c * bins + b] = b % 2 === 0 ? peak : -peak / 2;
    }
    const field: TLfpField = {
      contacts,
      bins,
      binMs: 1,
      start: 0,
      kind: 'value',
      data,
      scale: 0.5,
    };

    expect(fieldLimit(field)).toBe(197 * 0.5);
  });

  it('falls back on 1 µV for a silent field', () => {
    expect(fieldLimit(minMaxField(10, 0, 0))).toBe(1);
  });
});

describe('fieldLimit on a field silent at most contacts', () => {
  it("takes the whole field's loudest instead of the silent typical contact", () => {
    const data = new Int16Array(10_000);
    data.fill(3000, 0, 300);
    const field: TLfpField = {
      contacts: 100,
      bins: 100,
      binMs: 1,
      start: 0,
      kind: 'value',
      data,
      scale: 0.5,
    };

    expect(fieldLimit(field)).toBe(1500);
  });
});

describe('traceLimit', () => {
  it('reads the loudest values over the whole field, wherever they are', () => {
    const data = new Int16Array(10_000).fill(100);
    data.fill(-3000, 0, 20);
    const field: TLfpField = {
      contacts: 100,
      bins: 100,
      binMs: 1,
      start: 0,
      kind: 'value',
      data,
      scale: 0.5,
    };

    expect(traceLimit(field)).toBe(1500);
  });
});
