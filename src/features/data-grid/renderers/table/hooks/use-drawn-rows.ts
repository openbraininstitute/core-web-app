import { useDeferredValue, useState } from 'react';

import { FIRST_ROWS_HEIGHT, SCROLL_STEP } from '@/features/data-grid/renderers/table/constants';

export function useDrawnRows(pageIds: ReadonlyArray<string>, rowHeight: number) {
  const [steps, setSteps] = useState(0);
  const page = pageIds.join(' ');
  const settled = useDeferredValue(page) === page;

  const count = pageIds.length;
  const first = Math.ceil(FIRST_ROWS_HEIGHT / rowHeight);
  const above = Math.floor(((steps - 1) * SCROLL_STEP) / rowHeight);
  const from = settled ? 0 : Math.max(0, Math.min(above, count - first));
  const to = settled
    ? count
    : Math.min(count, Math.ceil((steps * SCROLL_STEP) / rowHeight) + first);

  return {
    from,
    to,
    followScroll: (scrollTop: number) => setSteps(Math.ceil(scrollTop / SCROLL_STEP)),
  };
}
