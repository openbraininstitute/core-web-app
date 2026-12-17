import { useEffect, useEffectEvent } from 'react';

import { frameTime } from '@/features/learn/walkthroughs/helpers';

import type { IAutoplayOptions } from '@/features/learn/walkthroughs/types';

/** Plays a walkthrough frame by frame; `time` drives the stage's progress bar, so both share one clock. */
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
