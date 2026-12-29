import { existsSync } from 'node:fs';

import { expect, it } from 'vitest';

import { INFO_PICTURES, pagePicture } from '@/ui/segments/landing/layout/hero/info-pictures';
import { randomTileImageOrder } from '@/ui/segments/landing/layout/hero/tile-image-order';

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
    const picture = INFO_PICTURES[pagePicture(slug, 8)];
    expect(picture.src).toContain(`/${slug}-v2-`);
    expect(picture.full).toBe(true);
  }
});

it('rotates through the latest batch alone, with no earlier versions', () => {
  expect(INFO_PICTURES).toHaveLength(9);
  expect(new Set(INFO_PICTURES.map(({ src }) => src)).size).toBe(9);
  for (const picture of INFO_PICTURES) {
    expect(picture.src).toMatch(/^\/static\/hexa-tiles\/info\/.+-v2-[0-9a-f]{12}\.webp$/);
    expect(existsSync(`public${picture.src}`)).toBe(true);
    expect(picture.full).toBe(true);
  }
  const order = randomTileImageOrder(0, () => 0.5, INFO_PICTURES.length);
  expect(new Set(order).size).toBe(INFO_PICTURES.length);
  expect(order[0]).not.toBe(0);
  expect(pagePicture('financing', order[0])).toBe(order[0]);
});
