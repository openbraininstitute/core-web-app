import { readFileSync } from 'node:fs';

import { expect, it } from 'vitest';

import { MEDIA_LOCAL_PATH } from '@/features/media/constants';
import manifest from '@/features/media/manifest.json';
import { LANDING_SUBJECTS } from '@/ui/segments/landing/landing-tile-icons';

it('gives every landing tile an icon from the media manifest', () => {
  expect(LANDING_SUBJECTS.length).toBeGreaterThan(0);
  for (const { word, icon } of LANDING_SUBJECTS) {
    expect(icon, word).toMatch(/\/website\/landing\/icons\/[a-z-]+\.png$/);
  }
});

it('lists every media file the tile renderer loads in the media manifest', () => {
  const source = readFileSync('src/ui/segments/landing/landing-tile-renderer.js', 'utf8');
  const paths = [...source.matchAll(/'(\/media\/[^']+)'/g)].map(([, path]) => path);

  expect(paths.length).toBeGreaterThan(0);
  for (const path of paths) {
    expect(path.slice(MEDIA_LOCAL_PATH.length + 1) in manifest, path).toBe(true);
  }
});

it('lists every shine frame of the page hero tiles in the media manifest', () => {
  const frames = Object.keys(manifest).filter((name) =>
    /^website\/hexa-tiles\/shine-\d{2}\.png$/.test(name)
  );

  expect(frames).toHaveLength(20);
});

it('loads every page hero tile picture with CORS so WebGL can read it from the media domain', () => {
  const source = readFileSync('src/ui/segments/landing/layout/hero/hexa-tile-renderer.js', 'utf8');
  const images = source.match(/new Image\(\)/g) ?? [];

  expect(images.length).toBeGreaterThan(0);
  expect(source.match(/crossOrigin = 'anonymous'/g)).toHaveLength(images.length);
});
