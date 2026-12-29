import { expect, it } from 'vitest';

import { mobileIconLayout } from '@/ui/segments/landing/mobile-icon-layout';

it('keeps complete mobile icon tiles and shadows inside the field with readable, varied sizes', () => {
  for (const span of [1000, 1100, 1400, 1800]) {
    for (const value of [0, 0.2, 0.5, 0.8, 0.999]) {
      const tiles = mobileIconLayout(span, 520, 1040, () => value);
      expect(tiles).toHaveLength(4);
      const radii = tiles.map(({ r }) => r);
      expect(Math.min(...radii)).toBeGreaterThanOrEqual(106);
      expect(Math.max(...radii) / Math.min(...radii)).toBeGreaterThan(1.3);
      for (const { x, y, r } of tiles) {
        const bound = r * 1.25 + 16;
        expect(x - bound).toBeGreaterThanOrEqual(930 - span / 2);
        expect(x + bound).toBeLessThanOrEqual(930 + span / 2);
        expect(y - bound).toBeGreaterThan(0);
        expect(y + bound).toBeLessThan(1040);
      }
    }
  }
});
