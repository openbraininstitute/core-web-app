import { expect, it } from 'vitest';

import { landscapeArtworkLayout } from '@/ui/segments/landing/landscape-artwork-layout';

it('keeps equal clear space on either side of the tile field on sideways phones', () => {
  for (const [width, height] of [
    [568, 320],
    [667, 375],
    [844, 390],
    [932, 430],
    [844, 280],
  ]) {
    const copyRight = 20 + width * 0.4;
    const {
      scale,
      fieldX,
      modelX,
      width: stageWidth,
    } = landscapeArtworkLayout(width, height, copyRight);
    const field = fieldX * scale;
    const modelLeft = (modelX - 380) * scale;
    expect(field - copyRight).toBeCloseTo(modelLeft - field);
    expect(field).toBeGreaterThan(copyRight);
    expect(modelX + 380).toBeLessThanOrEqual(stageWidth + 10);
  }
});
