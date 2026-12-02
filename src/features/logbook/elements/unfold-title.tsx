import { isNil } from 'es-toolkit';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';

import { SPRING_UNFOLD } from '@/constants/motion';
import { UNFOLD_CLOSE_MS, UNFOLD_OPEN_MS } from '@/features/logbook/constants';
import { TitleTag } from '@/features/logbook/types';
import { cn } from '@/utils/css-class';

import type { IUnfoldTitleProps } from '@/features/logbook/types';

/** The soft leading edge of the text while it unrolls; 0 px is no fade at all. */
const edge = (px: number): string =>
  `linear-gradient(180deg, #000 calc(100% - ${px}px), rgba(0,0,0,0) 100%)`;

/**
 * A title cut to its first lines that unfolds in place, on hover, to its full text; what is under
 * it moves down with it. The layout changes once and motion animates the change with transforms
 * (a FLIP layout animation, no height animated, so no reflow per frame): the box springs open,
 * clipping the text, and the content below slides with it (`layout="position"` in the same
 * LayoutGroup). The text's bottom edge fades while it unrolls. A title that fits does nothing.
 */
export function UnfoldTitle({ as, text, clamp, className }: IUnfoldTitleProps) {
  const Heading = as === TitleTag.H1 ? motion.h1 : motion.h2;
  const heading = useRef<HTMLHeadingElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const reduce = useReducedMotion();
  useEffect(() => () => clearTimeout(timer.current), []);

  // Hover intent: a pointer passing over opens nothing, a short leave closes nothing.
  const after = (ms: number, run: () => void): void => {
    clearTimeout(timer.current);
    timer.current = setTimeout(run, ms);
  };
  const enter = (): void =>
    after(UNFOLD_OPEN_MS, () => {
      const shown = heading.current;
      if (isNil(shown) || shown.scrollHeight <= shown.clientHeight) return;
      setOpen(true);
    });
  const leave = (): void => after(UNFOLD_CLOSE_MS, () => setOpen(false));
  const spring = reduce ? { duration: 0 } : SPRING_UNFOLD;

  return (
    <motion.div
      layout
      transition={spring}
      className="min-w-0 overflow-hidden"
      onPointerEnter={enter}
      onPointerLeave={leave}
    >
      <Heading
        ref={heading}
        layout="position"
        className={cn(className, !open && clamp)}
        initial={false}
        animate={{ maskImage: open && !reduce ? [edge(0), edge(18), edge(0)] : edge(0) }}
        transition={{
          layout: spring,
          maskImage: { duration: 0.55, times: [0, 0.3, 1], ease: 'easeOut' },
        }}
      >
        {text}
      </Heading>
    </motion.div>
  );
}
