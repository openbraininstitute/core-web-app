import { act, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { colourScale } from '@/features/lfp-viewer/colour-scale';
import { FieldPlot, FieldPlotMode } from '@/features/lfp-viewer/field-plot';
import { createTimeCursor } from '@/features/sonata-viewer/time-cursor';

import type { TLfpField } from '@/features/lfp-viewer/summary';

const WIDTH = 462;
const HEIGHT = 228;
// Two lanes of 100 px under a margin of 6
const FIRST = 50;
const SECOND = 150;

const field: TLfpField = {
  contacts: 2,
  bins: 4,
  binMs: 1,
  start: 0,
  kind: 'value',
  data: Int16Array.of(1, 2, 3, 4, 4, 3, 2, 1),
  scale: 1,
};

function plot() {
  const onContactClick = vi.fn();
  const onWindowChange = vi.fn();
  const { container } = render(
    <FieldPlot
      mode={FieldPlotMode.Traces}
      field={field}
      scale={colourScale(1)}
      traceLimit={1}
      rows={[]}
      traces={[3, 7]}
      tracingTicked={false}
      traceLabels={['e3', 'e7']}
      colours={new Map()}
      traceRows={null}
      minSpanMs={0.1}
      onLanesInView={() => {}}
      gain={1}
      laneHeight={100}
      window={[0, 4]}
      onWindowChange={onWindowChange}
      selectedContact={null}
      onContactClick={onContactClick}
      hoveredContact={null}
      contactRows={() => []}
      clickHint={() => ''}
      timeCursor={createTimeCursor()}
      events={[]}
      footer={() => null}
    />
  );
  const box = container.querySelector('.cursor-crosshair') as HTMLElement;
  const at = (clientX: number, clientY: number) => ({ clientX, clientY, button: 0, pointerId: 1 });
  const click = (y: number) => {
    fireEvent.pointerDown(box, at(200, y));
    fireEvent.pointerUp(box, at(200, y));
  };
  const startDrag = (y: number) => {
    fireEvent.pointerDown(box, at(200, y));
    fireEvent.pointerMove(box, at(260, y));
  };
  const endDrag = (y: number) => fireEvent.pointerUp(box, at(260, y));
  const doubleClick = (y: number) => fireEvent.doubleClick(box, at(200, y));
  return { onContactClick, onWindowChange, click, startDrag, endDrag, doubleClick };
}

const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

describe('FieldPlot clicks', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(WIDTH);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(HEIGHT);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(private readonly seen: () => void) {}
        observe() {
          this.seen();
        }
        disconnect() {}
      }
    );
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('picks a contact once a double click is no longer possible', () => {
    const { click, onContactClick } = plot();
    click(FIRST);
    wait(499);
    expect(onContactClick).not.toHaveBeenCalled();
    wait(1);
    expect(onContactClick.mock.calls).toEqual([[3]]);
  });

  it('picks the second of two contacts clicked in a hurry', () => {
    const { click, onContactClick } = plot();
    click(FIRST);
    wait(200);
    click(SECOND);
    wait(1000);
    expect(onContactClick.mock.calls).toEqual([[7]]);
  });

  it('picks nothing on a double click, across two lanes either', () => {
    const { click, doubleClick, onContactClick, onWindowChange } = plot();
    click(FIRST);
    wait(100);
    click(SECOND);
    doubleClick(SECOND);
    wait(1000);
    expect(onContactClick).not.toHaveBeenCalled();
    expect(onWindowChange.mock.calls).toEqual([[null]]);
  });

  it('drops a click a drag follows, however long the drag', () => {
    const { click, startDrag, endDrag, onContactClick, onWindowChange } = plot();
    click(FIRST);
    wait(200);
    startDrag(FIRST);
    wait(1000);
    endDrag(FIRST);
    wait(1000);
    expect(onContactClick).not.toHaveBeenCalled();
    expect(onWindowChange).toHaveBeenCalledTimes(1);
  });
});
