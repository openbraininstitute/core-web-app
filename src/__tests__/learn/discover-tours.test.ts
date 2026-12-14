import { describe, expect, it } from 'vitest';

import {
  discoverTours,
  OnboardingDiscoverSteps,
  projectTour,
} from '@/ui/segments/app-setup/discover-app';

import type { Tour } from 'nextstepjs';

const projectSteps = (tours: Tour[]) => tours.find((t) => t.tour === projectTour)?.steps ?? [];
const selectors = (tours: Tour[]) => projectSteps(tours).map((s) => s.selector);

describe('discoverTours', () => {
  it('is the tours as they are while the AI button is off, Learn in place of Help', () => {
    expect(discoverTours({ aiButton: false })).toBe(OnboardingDiscoverSteps);
    expect(selectors(OnboardingDiscoverSteps)).toContain('#workspace-learn');
    expect(selectors(OnboardingDiscoverSteps)).not.toContain('#workspace-help');
    expect(selectors(OnboardingDiscoverSteps)).toContain('#workspace-ai');
  });

  it('points the AI step at the AI button when the flag puts one in the top menu', () => {
    const tours = discoverTours({ aiButton: true });
    expect(selectors(tours)).not.toContain('#workspace-ai');
    expect(selectors(tours).at(-1)).toBe('#workspace-ai-button');
    expect(projectSteps(tours)).toHaveLength(projectSteps(OnboardingDiscoverSteps).length);
  });

  it('leaves the other tours alone', () => {
    const tours = discoverTours({ aiButton: true });
    for (const [i, tour] of tours.entries())
      if (tour.tour !== projectTour) expect(tour).toBe(OnboardingDiscoverSteps[i]);
  });
});
