import { createHash } from 'node:crypto';

import sharp from 'sharp';

const COMPARE_WIDTH = 728;
const PIXEL_TOLERANCE = 28;
const CHANGED_SHARE = 0.002;

async function pixels(image: Buffer) {
  const { data, info } = await sharp(image)
    .resize({ width: COMPARE_WIDTH })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
}

/** True when two screenshots differ in too few pixels to see, so a new run keeps the old file. */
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

export const toAvif = (png: Buffer) =>
  sharp(png).avif({ quality: 60, effort: 6, chromaSubsampling: '4:4:4' }).toBuffer();

/** A short content hash for an image's URL, so browsers fetch it again only when it changes. */
export const hashOf = (bytes: Buffer) =>
  createHash('sha256').update(bytes).digest('hex').slice(0, 10);
