import { describe, expect, it } from 'vitest';

import { phoneChapterLayout } from '@/ui/segments/project/walkthrough/helpers';

const chapter = {
  width: 378,
  titleHeight: 36,
  tailHeight: 160,
  ai: false,
  closing: false,
};

describe('phoneChapterLayout', () => {
  it('keeps the centred layout when it clears the chapter menu', () => {
    const layout = phoneChapterLayout({ ...chapter, height: 696, navTop: 2000 });
    expect(layout).toEqual({ titleTop: 133, mediaTop: 209, copyTop: 415 });
  });

  it('lifts the roomy layout above the chapter menu when that is enough', () => {
    const layout = phoneChapterLayout({ ...chapter, tailHeight: 230, height: 678, navTop: 612 });
    expect(layout).toEqual({ titleTop: 88.5, mediaTop: 164.5, copyTop: 366 });
  });

  it('uses the smaller gaps when lifting is not enough', () => {
    const layout = phoneChapterLayout({ ...chapter, tailHeight: 230, height: 678, navTop: 600 });
    expect(layout).toEqual({ titleTop: 109.25, mediaTop: 161.25, copyTop: 350.75 });
    expect(layout.copyTop + 230).toBeLessThanOrEqual(600 - 16);
  });

  it('never lifts the title under the top arrow', () => {
    const layout = phoneChapterLayout({ ...chapter, height: 678, navTop: 300 });
    expect(layout.titleTop).toBe(84);
  });
});
