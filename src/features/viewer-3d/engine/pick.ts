/** The pick's window of the view: the whole view's size and the window's top left corner, device pixels, y down. */
export interface IPickWindow {
  width: number;
  height: number;
  left: number;
  top: number;
}

/** Clears the `pixels` of the pick's window `at` (rows top down) past the view's edges: the pick draws past them. */
export function inView(pixels: Uint8Array, side: number, at: IPickWindow): Uint8Array {
  for (let row = 0; row < side; row++) {
    for (let column = 0; column < side; column++) {
      const x = at.left + column;
      const y = at.top + row;
      if (x < 0 || y < 0 || x >= at.width || y >= at.height) {
        pixels.fill(0, 4 * (row * side + column), 4 * (row * side + column + 1));
      }
    }
  }
  return pixels;
}

/**
 * The number drawn nearest the middle of a square of pixels `side` wide, read back as RGBA bytes holding the number
 * plus one, little-endian; null where nothing is drawn in it.
 */
export function cellNearMiddle(pixels: Uint8Array, side: number): number | null {
  const middle = (side - 1) / 2;
  let cell: number | null = null;
  let least = Number.POSITIVE_INFINITY;
  for (let i = 0; i < side * side; i++) {
    const id =
      (pixels[4 * i] |
        (pixels[4 * i + 1] << 8) |
        (pixels[4 * i + 2] << 16) |
        (pixels[4 * i + 3] << 24)) >>>
      0;
    if (id === 0) continue;
    const away = Math.hypot((i % side) - middle, Math.floor(i / side) - middle);
    if (away < least) {
      least = away;
      cell = id - 1;
    }
  }
  return cell;
}
