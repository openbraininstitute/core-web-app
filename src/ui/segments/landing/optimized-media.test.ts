import { existsSync, statSync } from 'node:fs';

import { expect, it } from 'vitest';

import { MEDIA_ORIGIN } from '@/features/media/constants';

import { optimizedMedia } from './optimized-media';
import manifest from './optimized-media.json';

it('ships every optimized asset and reduces the automatic tour to under 1.5 MB', () => {
  let previews = 0;
  for (const variants of Object.values(manifest)) {
    for (const [variant, file] of Object.entries(variants)) {
      expect(existsSync(`public${file.src}`), file.src).toBe(true);
      expect(statSync(`public${file.src}`).size).toBe(file.bytes);
      expect(file.bytes).toBeLessThanOrEqual(file.originalBytes);
      if (variant === 'preview') previews += file.bytes;
    }
  }
  expect(previews).toBeGreaterThan(0);
  expect(previews).toBeLessThan(1_500_000);
});

it('gives the media URL of a variant and leaves unknown URLs intact', () => {
  expect(optimizedMedia('/media/website/landing/dendrite-ride.mp4', 'preview')).toMatch(
    new RegExp(`^${MEDIA_ORIGIN}/[0-9a-f]{16}/website/optimized/dendrite-ride-preview-`)
  );
  expect(optimizedMedia('/unknown.mp4')).toBe('/unknown.mp4');
});
