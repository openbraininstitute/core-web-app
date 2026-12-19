import { describe, expect, it } from 'vitest';

import {
  actionLabel,
  calloutSide,
  cameraOf,
  frameTime,
  glassMask,
  kebab,
  padBox,
  pageHref,
  plainFirstLine,
  seenBox,
  shapeOf,
  targetOf,
  walkthroughSections,
} from '@/features/learn/walkthroughs/helpers';

import type { TWalkthroughSpec } from '@/features/learn/walkthroughs/types';

const SPEC: TWalkthroughSpec = {
  title: 'T',
  page: 'data/morphology',
  steps: [{ actions: [{ action: 'click', target: 'Mouse', title: 'Pick it' }] }],
};

describe('walkthrough helpers', () => {
  it('reads a target in each of its forms', () => {
    expect(targetOf('Mouse')).toEqual({ form: 'text', value: 'Mouse' });
    expect(targetOf({ area: 'Filters' })).toEqual({ form: 'area', value: 'Filters' });
    expect(targetOf({ kind: 'table' })).toEqual({ form: 'kind', value: 'table' });
  });

  it('labels an action by its title, its description, or what it does', () => {
    expect(actionLabel({ action: 'click', target: 'Mouse', title: 'Pick it' })).toBe('Pick it');
    expect(
      actionLabel({
        action: 'click',
        target: 'Mouse',
        description: '- Click **Mouse** [here](x)\nmore',
      })
    ).toBe('Click Mouse here');
    expect(actionLabel({ action: 'type', target: 'Name', value: 5 })).toBe('Type 5 in "Name".');
    expect(actionLabel({ action: 'highlight', target: { area: 'Filters' } })).toBe(
      'Look at the "Filters" area.'
    );
  });

  it('strips Markdown from a first line', () => {
    expect(plainFirstLine('## A `code` and _soft_ word\nsecond')).toBe('A code and soft word');
  });

  it('recommends a walkthrough in its page section unless told otherwise', () => {
    expect(walkthroughSections(SPEC)).toEqual(['data']);
    expect(walkthroughSections({ ...SPEC, sections: ['workflows'] })).toEqual(['workflows']);
    expect(walkthroughSections({ ...SPEC, page: '/app/virtual-lab' })).toEqual([]);
  });

  it('changes shape with the steps, not with their words', () => {
    const words = {
      ...SPEC,
      title: 'Other',
      steps: [{ actions: [{ ...SPEC.steps[0].actions[0], title: 'x' }] }],
    };
    expect(shapeOf(words)).toBe(shapeOf(SPEC));
    const moved = { ...SPEC, steps: [{ actions: [{ action: 'click' as const, target: 'Rat' }] }] };
    expect(shapeOf(moved)).not.toBe(shapeOf(SPEC));
  });

  it('links a page under the project, or as it is', () => {
    expect(pageHref('data', '/app/virtual-lab/l/p')).toBe('/app/virtual-lab/l/p/data');
    expect(pageHref('/app/virtual-lab', '/x')).toBe('/app/virtual-lab');
    expect(pageHref('home', '/app/virtual-lab/l/p')).toBe('/app/virtual-lab/l/p');
    expect(kebab(' Data table! ')).toBe('data-table');
  });
});

describe('walkthrough stage geometry', () => {
  const shot = { w: 1000, h: 500 };

  it('gives a frame more time for more words, up to a limit', () => {
    expect(frameTime({})).toBe(2600);
    expect(frameTime({ title: 'abcd' })).toBe(2740);
    expect(frameTime({ description: 'x'.repeat(5000) })).toBe(9000);
  });

  it('zooms toward a small target, not a large one', () => {
    expect(cameraOf({ x: 100, y: 100, w: 100, h: 50 }, shot)).toEqual({
      zoom: 1.08,
      x: 0.15,
      y: 0.25,
    });
    expect(cameraOf({ x: 0, y: 0, w: 800, h: 400 }, shot).zoom).toBe(1);
  });

  it('finds where the camera shows a box', () => {
    const seen = seenBox({ x: 100, y: 100, w: 100, h: 50 }, shot);
    expect(seen.w).toBeCloseTo(0.108);
    expect(seen.x).toBeCloseTo(0.15 + (0.1 - 0.15) * 1.08);
  });

  it('cuts the box out of the glass, wherever it is', () => {
    const mask = glassMask({ x: 250, y: 0, w: 500, h: 250 }, shot);
    expect(mask.maskSize).toBe('100% 100%, 50% 50%');
    expect(mask.maskPosition).toBe('0 0, 50% 0%');
    expect(glassMask({ x: 0, y: 0, w: 1000, h: 500 }, shot).maskPosition).toBe('0 0, 0% 0%');
  });

  it('rounds the hole like the border, never past half its side', () => {
    const hole = (radius: number) =>
      decodeURIComponent(glassMask({ x: 0, y: 0, w: 40, h: 20 }, shot, radius).maskImage);
    expect(hole(8)).toContain("viewBox='0 0 40 20'");
    expect(hole(8)).toContain("rx='8'");
    expect(hole(99)).toContain("rx='10'");
    expect(hole(0)).toContain("rx='0'");
  });

  it('puts a callout on the side with room, right and left first', () => {
    expect(calloutSide({ x: 0.05, y: 0.1, w: 0.1, h: 0.05 }, 0.32)).toBe('right');
    expect(calloutSide({ x: 0.8, y: 0.1, w: 0.15, h: 0.05 }, 0.32)).toBe('left');
    expect(calloutSide({ x: 0, y: 0.1, w: 1, h: 0.1 }, 0.32)).toBe('below');
    expect(calloutSide({ x: 0, y: 0.7, w: 1, h: 0.2 }, 0.32)).toBe('above');
  });

  it('pads a box but keeps it on the shot', () => {
    expect(padBox({ x: 2, y: 10, w: 50, h: 20 }, shot, 6)).toEqual({ x: 0, y: 4, w: 58, h: 32 });
    expect(padBox({ x: 990, y: 490, w: 10, h: 10 }, shot, 6)).toEqual({
      x: 984,
      y: 484,
      w: 16,
      h: 16,
    });
  });
});
