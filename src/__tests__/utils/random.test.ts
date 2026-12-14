import { describe, expect, it } from 'vitest';

import { mulberry32 } from '@/utils/random';

describe('mulberry32', () => {
  it('gives the same numbers for the same seed', () => {
    const rand = mulberry32(42);
    expect([rand(), rand(), rand()]).toEqual([
      0.6011037519201636, 0.44829055899754167, 0.8524657934904099,
    ]);
  });

  it('stays in [0, 1)', () => {
    const rand = mulberry32(7);
    for (let i = 0; i < 1000; i += 1) {
      const n = rand();
      expect(n >= 0 && n < 1).toBe(true);
    }
  });
});
