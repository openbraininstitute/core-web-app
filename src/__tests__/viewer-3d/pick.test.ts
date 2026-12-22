// @vitest-environment node

import { describe, expect, it } from 'vitest';

import { cellNearMiddle, inView } from '@/features/viewer-3d/engine/pick';

/** A square of pixels three wide with these numbers drawn at these places, a row after another. */
function square(cells: Record<number, number>): Uint8Array {
  const pixels = new Uint8Array(4 * 9);
  for (const [place, cell] of Object.entries(cells)) {
    new DataView(pixels.buffer).setUint32(4 * Number(place), cell + 1, true);
  }
  return pixels;
}

describe('the number of a pick', () => {
  it('is none where nothing is drawn', () => {
    expect(cellNearMiddle(square({}), 3)).toBeNull();
  });

  it('is the one drawn at the middle, whatever is around it', () => {
    expect(cellNearMiddle(square({ 0: 5, 3: 6, 4: 7, 8: 8 }), 3)).toBe(7);
  });

  it('is the nearest to the middle where the middle has none', () => {
    expect(cellNearMiddle(square({ 0: 5, 7: 6 }), 3)).toBe(6);
    expect(cellNearMiddle(square({ 8: 5 }), 3)).toBe(5);
  });

  it('has its number from all four bytes', () => {
    expect(cellNearMiddle(square({ 4: 0 }), 3)).toBe(0);
    expect(cellNearMiddle(square({ 4: 70_000 }), 3)).toBe(70_000);
    expect(cellNearMiddle(square({ 4: 3_000_000_000 }), 3)).toBe(3_000_000_000);
  });
});

describe('the pick window inside the view', () => {
  const all = { 0: 1, 1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 7, 7: 8, 8: 9 };
  const drawn = (pixels: Uint8Array) =>
    [...Array(9).keys()].filter((i) => new DataView(pixels.buffer).getUint32(4 * i, true) !== 0);

  it('keeps every pixel of a window inside the view', () => {
    const pixels = square(all);
    expect(inView(pixels, 3, { width: 10, height: 10, left: 0, top: 0 })).toBe(pixels);
    expect(drawn(pixels)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('clears the pixels past the top left corner', () => {
    expect(drawn(inView(square(all), 3, { width: 10, height: 10, left: -1, top: -2 }))).toEqual([
      7, 8,
    ]);
  });

  it('clears the pixels past the bottom right corner, the edge itself out', () => {
    expect(drawn(inView(square(all), 3, { width: 10, height: 10, left: 8, top: 9 }))).toEqual([
      0, 1,
    ]);
  });

  it('leaves the middle to the nearest number still in the view', () => {
    const pixels = inView(square({ 3: 6, 4: 7 }), 3, { width: 10, height: 10, left: 9, top: 0 });
    expect(cellNearMiddle(pixels, 3)).toBe(6);
  });
});
