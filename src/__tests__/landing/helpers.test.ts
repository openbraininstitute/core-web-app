import { afterEach, describe, expect, it, vi } from 'vitest';

import { viewportRect } from '@/ui/segments/landing/helpers';

function zoomedMark(rect: DOMRect) {
  const stage = document.createElement('div');
  stage.style.setProperty('zoom', '0.5');
  const mark = document.createElement('span');
  stage.append(mark);
  document.body.append(stage);
  Object.defineProperty(mark, 'offsetHeight', { value: 110 });
  vi.spyOn(mark, 'getBoundingClientRect').mockReturnValue(rect);
  return { stage, mark };
}

describe('viewportRect', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.replaceChildren();
  });

  it('keeps a rect the browser already gives in viewport px', () => {
    const { mark } = zoomedMark(new DOMRect(50, 100, 1, 55));
    expect(viewportRect(mark)).toEqual(new DOMRect(50, 100, 1, 55));
  });

  it("scales a rect given in the zoom's own px into viewport px", () => {
    const { mark } = zoomedMark(new DOMRect(100, 200, 2, 110));
    expect(viewportRect(mark)).toEqual(new DOMRect(50, 100, 1, 55));
  });

  it('leaves an unzoomed element as it is', () => {
    const { stage, mark } = zoomedMark(new DOMRect(10, 20, 1, 110));
    stage.style.removeProperty('zoom');
    expect(viewportRect(mark)).toEqual(new DOMRect(10, 20, 1, 110));
  });
});
