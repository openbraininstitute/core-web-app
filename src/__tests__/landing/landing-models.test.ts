import { expect, it } from 'vitest';

import { LANDING_MODELS, landingModelsForViewport } from '@/ui/segments/landing/landing-models';
import manifest from '@/ui/segments/landing/optimized-media.json';

it('preserves the desktop master while using a much smaller full-length column on phones', () => {
  expect(landingModelsForViewport(false)).toBe(LANDING_MODELS);
  expect(landingModelsForViewport(false)[0].video).toBe('/static/landing-v1/microcircuits.mp4?v=2');
  const phone = landingModelsForViewport(true);
  const file = manifest['/static/landing-v1/microcircuits.mp4'].full;
  expect(phone[0].video).toBe(file.src);
  expect(file.bytes).toBeLessThan(file.originalBytes * 0.4);
  expect(phone.map(({ heroBounds }) => heroBounds)).toEqual(
    LANDING_MODELS.map(({ heroBounds }) => heroBounds)
  );
});
