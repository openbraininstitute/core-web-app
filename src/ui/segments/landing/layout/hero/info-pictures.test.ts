import { existsSync } from 'node:fs';

import { expect, it } from 'vitest';

import { INFO_PICTURES, pagePicture } from './info-pictures';
import { randomTileImageOrder } from './tile-image-order';

it('opens each named information page on its supplied illustration', () => {
  for (const slug of [
    'about',
    'contact',
    'features',
    'mission',
    'news',
    'pricing',
    'privacy',
    'team',
    'the-real-digital-brain-story',
  ]) {
    const picture = INFO_PICTURES[pagePicture(slug, 15)];
    expect(picture.src).toContain(`/${slug}-v2-`);
    expect(picture.full).toBe(true);
  }
});

it('retains the earlier illustrated alternatives but excludes all plain models from rotation', () => {
  expect(INFO_PICTURES).toHaveLength(16);
  expect(new Set(INFO_PICTURES.map(({ src }) => src)).size).toBe(16);
  for (const picture of INFO_PICTURES) {
    expect(picture.src).toMatch(/^\/static\/hexa-tiles\/info\/.+\.webp$/);
    expect(existsSync(`public${picture.src}`)).toBe(true);
    expect(picture.full).toBe(true);
  }
  const order = randomTileImageOrder(0, () => 0.5, INFO_PICTURES.length);
  expect(new Set(order).size).toBe(INFO_PICTURES.length);
  expect(order[0]).not.toBe(0);
  expect(pagePicture('financing', order[0])).toBe(order[0]);
});
