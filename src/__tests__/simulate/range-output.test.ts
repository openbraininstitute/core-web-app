import { describe, expect, it } from 'vitest';

import { calculateRangeOutput } from '@/ui/segments/workflows/simulate/single-neuron/shared/helpers';

const STEPS = Array.from({ length: 13 }, (_, i) => i + 3);
const TENTHS = Array.from({ length: 41 }, (_, i) => (i - 20) / 10);

describe('calculateRangeOutput', () => {
  it('gives as many values as steps, from the start to the end, each one once', () => {
    for (const start of TENTHS)
      for (const end of TENTHS.filter((value) => value > start))
        for (const steps of STEPS) {
          const values = calculateRangeOutput(start, end, steps);

          expect(new Set(values).size, `${start} to ${end} in ${steps}`).toBe(steps);
          expect([values.length, values[0], values.at(-1)]).toEqual([steps, start, end]);
        }
  });

  it('spreads the values evenly', () => {
    expect(calculateRangeOutput(-0.5, 0.1, 5)).toEqual([-0.5, -0.35, -0.2, -0.05, 0.1]);
  });
});
