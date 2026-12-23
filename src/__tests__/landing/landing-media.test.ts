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
