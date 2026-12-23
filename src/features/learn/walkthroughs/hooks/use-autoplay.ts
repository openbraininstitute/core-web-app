import { useEffect, useEffectEvent } from 'react';

import { frameTime } from '@/features/learn/walkthroughs/helpers';

import type { IAutoplayOptions } from '@/features/learn/walkthroughs/types';

/**
 * Plays a walkthrough frame by frame. Each frame stays for `frameTime(frame)` ms, then the hook moves
 * to the next one; after the last frame it stops. Pass the returned `time` to the stage's progress
 * bar, so the bar and the timer run on one clock.
 *
 * While `visible` is false the clock holds, but the play state stays as it is. When the browser tab
 * gets hidden, playing stops. Play on the last frame starts again from frame 0.
 *
 * @param options - The player's state, owned by the caller.
 * @param options.at - Index of the frame shown now.
 * @param options.frames - Every frame of the walkthrough, in order (from `walkthroughFrames`).
 * @param options.playing - Whether the walkthrough is playing.
 * @param options.visible - False while the frames are out of sight: the clock holds. Defaults to true.
 * @param options.goTo - Shows the frame at the given index.
 * @param options.setPlaying - Sets the play state.
 * @returns `time`: how long the frame at `at` stays, ms, or null when not playing or not visible.
 *   `toggle`: plays when paused and pauses when playing; on the last frame it goes to frame 0 first.
 * @throws TypeError while playing and visible when `frames[at]` does not exist.
 */
export function useAutoplay({
  at,
  frames,
  playing,
  visible = true,
  goTo,
  setPlaying,
}: IAutoplayOptions) {
  const last = at === frames.length - 1;
  const time = playing && visible ? frameTime(frames[at]) : null;

  const advance = useEffectEvent((from: number) =>
    from >= frames.length - 1 ? setPlaying(false) : goTo(from + 1)
  );
  useEffect(() => {
    if (time === null) return;
    const timer = setTimeout(advance, time, at);
    return () => clearTimeout(timer);
  }, [at, time]);

  const pause = useEffectEvent(() => {
    if (document.hidden) setPlaying(false);
  });
  useEffect(() => {
    if (!playing) return;
    document.addEventListener('visibilitychange', pause);
    return () => document.removeEventListener('visibilitychange', pause);
  }, [playing]);

  const toggle = () => {
    if (playing) return setPlaying(false);
    if (last) goTo(0);
    setPlaying(true);
  };

  return { time, toggle };
}
