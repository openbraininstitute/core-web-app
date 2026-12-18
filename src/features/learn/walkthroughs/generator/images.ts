import { createHash } from 'node:crypto';

import sharp from 'sharp';

/** Width in px both screenshots are scaled to before they are compared. */
const COMPARE_WIDTH = 728;
/** Largest change in one colour channel (0 to 255) that still counts as the same pixel. */
const PIXEL_TOLERANCE = 28;
/** Share of changed pixels (0.2 %) below which two screenshots count as the same. */
const CHANGED_SHARE = 0.002;

/** Scales an image to `COMPARE_WIDTH` and returns its raw RGB bytes and size. */
async function pixels(image: Buffer) {
  const { data, info } = await sharp(image)
    .resize({ width: COMPARE_WIDTH })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
}

/**
 * Tells whether two screenshots look the same. Both are scaled to the same width; a pixel counts
 * as changed when one colour channel moves by more than 28, and the images match when under 0.2 %
 * of the pixels changed. A run uses it to skip a screenshot equal to the one before, and to keep
 * an old image file when the new one looks the same.
 *
 * @param a - The first image (PNG, AVIF or any format sharp reads).
 * @param b - The second image.
 * @returns `true` when the images have the same size after scaling and nearly no pixel changed.
 * @throws When sharp cannot decode one of the images.
 */
export async function nearlySame(a: Buffer, b: Buffer): Promise<boolean> {
  const [x, y] = await Promise.all([pixels(a), pixels(b)]);
  if (x.w !== y.w || x.h !== y.h) return false;
  let changed = 0;
  for (let i = 0; i < x.data.length; i += 3) {
    const moved = Math.max(
      Math.abs(x.data[i] - y.data[i]),
      Math.abs(x.data[i + 1] - y.data[i + 1]),
      Math.abs(x.data[i + 2] - y.data[i + 2])
    );
    if (moved > PIXEL_TOLERANCE) changed++;
  }
  return changed / (x.w * x.h) < CHANGED_SHARE;
}

/**
 * Encodes a screenshot as AVIF: quality 60, encoder effort 6 and full colour resolution (4:4:4).
 *
 * @param png - The screenshot as PNG bytes.
 * @returns A promise of the AVIF bytes.
 * @throws When sharp cannot decode the image.
 */
export const toAvif = (png: Buffer) =>
  sharp(png).avif({ quality: 60, effort: 6, chromaSubsampling: '4:4:4' }).toBuffer();

/**
 * Makes a short content hash for an image's URL (`?v=<hash>`), so browsers fetch the image again
 * only when it changes.
 *
 * @param bytes - The image file's bytes.
 * @returns The first 10 hex characters of the SHA-256 hash.
 */
export const hashOf = (bytes: Buffer) =>
  createHash('sha256').update(bytes).digest('hex').slice(0, 10);
