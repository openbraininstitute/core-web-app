import { expect, it } from 'vitest';

import { MEDIA_ORIGIN } from '@/features/media/constants';
import { mediaPathUrl } from '@/features/media/helpers';

import { LANDING_MODELS, landingModelsForViewport } from './landing-models';
import manifest from './optimized-media.json';

it('preserves the desktop master while using a much smaller full-length column on phones', () => {
  expect(landingModelsForViewport(false)).toBe(LANDING_MODELS);
  expect(landingModelsForViewport(false)[0].video).toMatch(
    new RegExp(`^${MEDIA_ORIGIN}/[0-9a-f]{16}/website/landing/microcircuits\\.mp4$`)
  );
  const phone = landingModelsForViewport(true);
  const file = manifest['/media/website/landing/microcircuits.mp4'].full;
  expect(phone[0].video).toBe(mediaPathUrl(file.src));
  expect(file.bytes).toBeLessThan(file.originalBytes * 0.4);
  expect(phone.map(({ heroBounds }) => heroBounds)).toEqual(
    LANDING_MODELS.map(({ heroBounds }) => heroBounds)
  );
});
