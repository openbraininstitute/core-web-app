import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { WalkthroughProgress } from '@/features/learn/walkthroughs/components/walkthrough-stage';

const fill = () =>
  screen.getByTestId('learn-walkthrough-progress').firstElementChild as HTMLElement;

describe('WalkthroughProgress', () => {
  afterEach(() => {
    Reflect.deleteProperty(HTMLElement.prototype, 'animate');
  });

  it('shows the frames before this one when paused, and a full bar on the last frame', () => {
    const { rerender } = render(<WalkthroughProgress at={1} count={4} time={null} />);
    expect(fill().style.transform).toBe('scaleX(0.25)');
    rerender(<WalkthroughProgress at={3} count={4} time={null} />);
    expect(fill().style.transform).toBe('scaleX(1)');
  });

  it('grows across the frame for its whole time while playing, then stops when paused', () => {
    const cancel = vi.fn();
    const animate = vi.fn(() => ({ cancel }));
    Object.defineProperty(HTMLElement.prototype, 'animate', { value: animate, configurable: true });
    const { rerender } = render(<WalkthroughProgress at={1} count={4} time={3000} />);
    expect(animate).toHaveBeenCalledWith(
      [{ transform: 'scaleX(0.25)' }, { transform: 'scaleX(0.5)' }],
      {
        duration: 3000,
        easing: 'linear',
        fill: 'forwards',
      }
    );
    rerender(<WalkthroughProgress at={1} count={4} time={null} />);
    expect(cancel).toHaveBeenCalledOnce();
  });
});
