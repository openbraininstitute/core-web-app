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

  it('lifts the copy above the chapter menu on a shorter screen', () => {
    const height = 678;
    const navTop = 612;
    const layout = phoneChapterLayout({ ...chapter, height, navTop });
    expect(layout.copyTop + chapter.tailHeight).toBeLessThanOrEqual(navTop - 16);
    expect(layout.titleTop).toBeGreaterThanOrEqual(84);
  });

  it('never lifts the title under the top arrow', () => {
    const layout = phoneChapterLayout({ ...chapter, height: 678, navTop: 300 });
    expect(layout.titleTop).toBe(84);
  });
});
