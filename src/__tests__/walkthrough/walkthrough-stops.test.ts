import { describe, expect, it } from 'vitest';

import {
  freshFlickOf,
  GLIDE_EASE,
  glideEaseFrom,
  NO_FLICK,
  reverseOf,
  stopFrom,
} from '@/ui/segments/project/walkthrough/stops';

const STOPS = [0, 900, 1800, 2700];

describe('stopFrom', () => {
  it('goes to the next stop down or up from a resting place', () => {
    expect(stopFrom(STOPS, 900, 1)).toBe(1800);
    expect(stopFrom(STOPS, 900, -1)).toBe(0);
  });

  it('goes on past where a glide is headed, not back to it', () => {
    // Gliding down from 900 to 1800, at 1700: counted from 1800, a turn down reaches 2700, not 1800 again.
    expect(stopFrom(STOPS, 1700, 1)).toBe(1800);
    expect(stopFrom(STOPS, 1800, 1)).toBe(2700);
    // Gliding up from 2700 to 1800, at 1926: counted from 1800, a turn up reaches 900 rather than 1800 again.
    expect(stopFrom(STOPS, 1926, -1)).toBe(1800);
    expect(stopFrom(STOPS, 1800, -1)).toBe(900);
  });

  it('ignores stops within 2 px, and has none past the ends', () => {
    expect(stopFrom(STOPS, 1801, -1)).toBe(900);
    expect(stopFrom(STOPS, 0, -1)).toBeNull();
    expect(stopFrom(STOPS, 2700, 1)).toBeNull();
  });
});

describe('reverseOf', () => {
  const none = { px: 0, events: 0 };
  const run = (deltas: number[], heldWay: number) =>
    deltas.reduce<ReturnType<typeof reverseOf>>((at, delta) => reverseOf(at, delta, heldWay), {
      ...none,
      back: false,
    });

  it('takes stray reversed ticks as a down swipe ends for no going back', () => {
    expect(run([-6], 1).back).toBe(false);
    expect(run([-30], 1).back).toBe(false);
    expect(run([-6, -30], 1).back).toBe(false);
    expect(run([-50, -40], 1).back).toBe(false);
  });

  it('takes a reversed swipe, or a mouse notch, for going back', () => {
    expect(run([-15, -25, -30], 1).back).toBe(true);
    expect(run([-100], 1).back).toBe(true);
    expect(run([100], -1).back).toBe(true);
  });

  it('starts again on an event the held way, and holds nothing when no turn is held', () => {
    expect(run([-30, -20, 8, -30], 1).back).toBe(false);
    expect(run([-100], 0).back).toBe(false);
  });
});

describe('freshFlickOf', () => {
  // one event per 16 ms, or at the times given
  const run = (deltas: number[], heldWay = 1, times = deltas.map((_, i) => 1000 + i * 16)) =>
    deltas.reduce<{ state: ReturnType<typeof freshFlickOf>; fresh: number }>(
      ({ state, fresh }, delta, i) => {
        const next = freshFlickOf(state, delta, heldWay, times[i]);
        return { state: next, fresh: fresh + (next.fresh ? 1 : 0) };
      },
      { state: { ...NO_FLICK, fresh: false }, fresh: 0 }
    ).fresh;
  const momentum = (from: number, events: number) =>
    Array.from({ length: events }, (_, i) => Math.max(1, Math.round(from * Math.exp(-i / 12))));

  it("takes a flick's own ramp and decaying momentum for one gesture", () => {
    expect(run([8, 20, 45, 60, 58, ...momentum(55, 60)])).toBe(0);
    // small bumps as it decays, and stray ticks at its end
    expect(run([60, 40, 42, 30, 31, 12, 13, 3, 2, 5, 1])).toBe(0);
  });

  it('takes a rise after the momentum has decayed for a new flick, each time', () => {
    const flick = [8, 30, 60, ...momentum(55, 20)];
    expect(run([...flick, ...flick])).toBe(1);
    expect(run([...flick, ...flick, ...flick])).toBe(2);
    // a finger's ramp starts below what is left of the momentum
    const ramped = [4, 12, 25, 40, 50, ...momentum(50, 17)];
    expect(run([...ramped, ...ramped])).toBe(1);
    // a smooth ramp, each event within 25 % of the one before
    expect(run([60, ...momentum(55, 30), 8, 14, 20, 24, 29, 35, 42, 50])).toBe(1);
  });

  it('takes the events of a stall handed over as one for the same momentum, not a new flick', () => {
    const tail = momentum(50, 40);
    // the 6 events of a 100 ms stall in one
    const merged = [
      ...tail.slice(0, 18),
      tail.slice(18, 24).reduce((a, b) => a + b),
      ...tail.slice(24),
    ];
    const times = merged.map((_, i) => 1000 + i * 16 + (i >= 18 ? 80 : 0));
    expect(run(merged, 1, times)).toBe(0);
    // the same event 16 ms after the one before is a finger again
    expect(run(merged)).toBe(1);
    // a plain event made 100 ms after the one before, and the momentum on after it
    const stalled = momentum(80, 40);
    expect(
      run(
        stalled,
        1,
        stalled.map((_, i) => 1000 + i * 16 + (i >= 10 ? 84 : 0))
      )
    ).toBe(0);
  });

  it("never counts a mouse wheel's even notches, the other way, or with nothing held", () => {
    expect(run([100, 100, 100, 100])).toBe(0);
    expect(run([...momentum(60, 20), 40].map((delta) => -delta))).toBe(0);
    expect(run([60, 10, 40], 0)).toBe(0);
  });

  it('takes a rise before the momentum has decayed for a while for the same gesture', () => {
    // a drag slowing down and speeding up again with the fingers still on the pad
    expect(run([60, 20, 55])).toBe(0);
    expect(run([60, 10, 40])).toBe(0);
    // a mouse's uneven notches under the system's wheel acceleration
    expect(run([40, 4, 40, 4, 40])).toBe(0);
  });
});

describe('glideEaseFrom', () => {
  it('is the plain glide from a standstill', () => {
    expect(glideEaseFrom(0, 900, 1000)).toEqual([...GLIDE_EASE]);
  });

  it('starts at the speed it is given and never overshoots', () => {
    const [x1, y1, x2, y2] = glideEaseFrom(2.5, 1300, 1000);
    expect((y1 / x1) * (1300 / 1000)).toBeCloseTo(2.5);
    expect(y1).toBeLessThanOrEqual(1);
    expect([x2, y2]).toEqual([GLIDE_EASE[2], GLIDE_EASE[3]]);
  });

  it('ignores a speed the other way', () => {
    expect(glideEaseFrom(-3, 900, 1000)).toEqual([...GLIDE_EASE]);
  });
});
