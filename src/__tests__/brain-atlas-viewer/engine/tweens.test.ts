import { describe, expect, it, vi } from 'vitest';

import { Tweens } from '@/features/brain-atlas-viewer/engine/tweens';

describe('Tweens', () => {
  it('moves a value to its end and calls done once', () => {
    const tweens = new Tweens(false);
    const [apply, done] = [vi.fn(), vi.fn()];
    const start = performance.now();
    tweens.to('cut', { from: 0, to: 10, ms: 100, apply, done });
    expect(tweens.step(start + 50)).toBe(true);
    expect(apply.mock.lastCall?.[0]).toBeGreaterThan(0);
    expect(tweens.step(start + 500)).toBe(false);
    expect(apply).toHaveBeenLastCalledWith(10);
    expect(done).toHaveBeenCalledOnce();
  });

  it('takes over from where the last one of its name was', () => {
    const tweens = new Tweens(false);
    const apply = vi.fn();
    tweens.to('glow', { from: 0, to: 1, ms: 10, apply });
    tweens.step(performance.now() + 100);
    tweens.to('glow', { from: 0, to: 0, ms: 10, apply });
    expect(apply).toHaveBeenLastCalledWith(1);
  });

  it('goes straight to the end when it is instant', () => {
    const apply = vi.fn();
    new Tweens(true).to('cut', { from: 0, to: 10, ms: 1000, delay: 500, apply });
    expect(apply).toHaveBeenCalledExactlyOnceWith(10);
  });

  it('tells a colour change from a change of shape', () => {
    const tweens = new Tweens(false);
    const change = { from: 0, to: 1, ms: 100, apply: vi.fn() };
    tweens.to('hover', { ...change, isColor: true });
    expect(tweens.reshapes).toBe(false);
    tweens.to('cut', change);
    expect(tweens.reshapes).toBe(true);
    tweens.step(performance.now() + 500);
    expect(tweens.reshapes).toBe(false);
  });
});
