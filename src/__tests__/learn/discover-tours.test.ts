import { describe, expect, it } from 'vitest';

import { OnboardingDiscoverSteps, projectTour } from '@/ui/segments/app-setup/discover-app';

const selectors = () =>
  (OnboardingDiscoverSteps.find((t) => t.tour === projectTour)?.steps ?? []).map((s) => s.selector);

describe('OnboardingDiscoverSteps', () => {
  it('has Learn in place of Help', () => {
    expect(selectors()).toContain('#workspace-learn');
    expect(selectors()).not.toContain('#workspace-help');
  });

  it('points the AI step at the AI button', () => {
    expect(selectors()).not.toContain('#workspace-ai');
    expect(selectors().at(-1)).toBe('#workspace-ai-button');
  });

  it('steps through the project toolbar from left to right', () => {
    expect(selectors()).toEqual([
      '#workspace-switcher',
      '#workspace-home',
      '#workspace-learn',
      '#workspace-explore-data',
      '#workspace-workflows',
      '#workspace-notebooks',
      '#workspace-reports',
      '#workspace-project-credits',
      '#workspace-feedbacks',
      '#workspace-ai-button',
    ]);
  });
});
