import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import PlanBody from '@/ui/segments/plans/body';

const cms = vi.hoisted(() => ({ hero: vi.fn(), body: vi.fn() }));
vi.mock('@/services/sanity/api/get-hero-content', () => ({ getHeroContent: cms.hero }));
vi.mock('@/services/sanity/api/get-rtf-content', () => ({ getRTFContent: cms.body }));

import { getHeroContent, getPricingContent, getRTFContent, getShowcase } from './content';
import { usesSanityContent } from './sources';

beforeEach(() => vi.clearAllMocks());

describe('public website content ownership', () => {
  it.each([
    '/',
    'about',
    'mission',
    'team',
    'resources',
    'notebooks',
    'contact',
    'features',
    'pricing',
    'gallery',
    'showcases',
    'sfn-2025',
    'the-real-digital-brain-story',
  ])('serves %s from the project without contacting the CMS', async (slug) => {
    expect(usesSanityContent(slug)).toBe(false);
    expect(await getHeroContent(slug)).toHaveProperty('title');
    expect(Array.isArray(await getRTFContent(slug))).toBe(true);
    expect(cms.hero).not.toHaveBeenCalled();
    expect(cms.body).not.toHaveBeenCalled();
  });

  it.each([
    'news',
    'privacy',
    'terms',
    'financing',
    'releasing-soon',
  ])('continues reading fresh %s content from Sanity', async (slug) => {
    cms.hero.mockResolvedValueOnce({ title: 'Updated in Sanity' });
    cms.body.mockResolvedValueOnce([{ _type: 'updated' }]);
    expect(usesSanityContent(`/${slug}`)).toBe(true);
    expect(await getHeroContent(slug)).toEqual({ title: 'Updated in Sanity' });
    expect(await getRTFContent(slug)).toEqual([{ _type: 'updated' }]);
    expect(cms.hero).toHaveBeenCalledWith(slug);
    expect(cms.body).toHaveBeenCalledWith(slug);
  });

  it('does not silently fall back to Sanity for a missing local page', async () => {
    await expect(getHeroContent('unconfigured-page')).rejects.toThrow('Missing local website page');
    expect(cms.hero).not.toHaveBeenCalled();
  });

  it('preserves the four public plans and handles missing showcases', async () => {
    expect((await getPricingContent()).map((plan) => plan.name)).toEqual(
      expect.arrayContaining(['Free', 'Pro', 'Enterprise', 'Education'])
    );
    expect(await getShowcase('does-not-exist')).toBeNull();
  });
});

it('renders every saved pricing plan even when a newer feature list is absent', async () => {
  const plans = await getPricingContent();
  expect(plans).toHaveLength(4);
  for (const plan of plans)
    expect(() => renderToStaticMarkup(createElement(PlanBody, { plan }))).not.toThrow();
  const absent = plans.filter((plan) => ['Education', 'Enterprise'].includes(plan.name));
  expect(absent.map((plan) => plan.extract_features)).toEqual([[], []]);
});

it.each([
  ['Free', '5 credits / extraction', '50 credits / extraction'],
  ['Pro', '2.5 credits / extraction', '25 credits / extraction'],
])('shows circuit extraction prices on the %s plan', async (name, small, large) => {
  const plan = (await getPricingContent()).find((p) => p.name === name);
  if (!plan) throw new Error(`Missing ${name} plan`);
  const html = renderToStaticMarkup(createElement(PlanBody, { plan }));
  expect(html).toContain('Extract');
  expect(html).toContain('Small circuit (≤ 20 neurons)');
  expect(html).toContain(small);
  expect(html).toContain('Large circuit (&gt; 20 neurons)');
  expect(html).toContain(large);
});
