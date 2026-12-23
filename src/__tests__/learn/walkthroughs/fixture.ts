import type { TWalkthrough } from '@/features/learn/walkthroughs/types';

const box = (x: number) => ({ image: 0, box: { x, y: 10, w: 100, h: 40 }, radius: 8 });

export const WALKTHROUGH: TWalkthrough = {
  id: 'browse-data',
  shot: { w: 1456, h: 819 },
  images: [
    '/images/learn/walkthroughs/browse-data/1-1.avif?v=a',
    '/images/learn/walkthroughs/browse-data/2-1.avif?v=b',
    '/images/learn/walkthroughs/browse-data/2-3.avif?v=c',
  ],
  spec: {
    title: 'Browse data',
    description: 'Find a **morphology**.',
    page: 'data',
    steps: [
      { title: 'Open Data', actions: [{ action: 'click', target: 'Data' }] },
      {
        title: 'Search and filter',
        actions: [
          { action: 'type', target: 'Search', value: 'pyramidal', title: 'Search' },
          { action: 'highlight', target: { area: 'Filters' }, description: 'The *filters*.' },
          { action: 'click', target: { kind: 'table' } },
        ],
      },
      { actions: [{ action: 'point', target: 'Download' }] },
    ],
  },
  marks: [
    [box(10)],
    [
      { ...box(20), image: 1 },
      { ...box(30), image: 1 },
      { ...box(40), image: 2 },
    ],
    [{ ...box(50), image: 2 }],
  ],
};
