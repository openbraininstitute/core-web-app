'use client';
// beui.dev/components/motion/shared-layout-bg — the app's palette, `div` only.

import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Children, cloneElement, isValidElement, useId, useState } from 'react';

import { SPRING_LAYOUT } from '@/constants/motion';
import { cn } from '@/utils/css-class';

import type { HTMLMotionProps, Variants } from 'motion/react';
import type { FocusEvent, MouseEvent, ReactNode } from 'react';

export interface ISharedLayoutBgProps extends Omit<HTMLMotionProps<'div'>, 'children'> {
  readonly children: ReactNode;
  readonly pillClassName?: string;
  /** Classes of the pill's box inside each item (to set its height). */
  readonly pillContainerClassName?: string;
  /** How far the pill reaches past each item on the left and right, in px. */
  readonly inset?: number;
}

type TItemProps = {
  className?: string;
  onMouseEnter?: (event: MouseEvent<HTMLElement>) => void;
  onFocus?: (event: FocusEvent<HTMLElement>) => void;
  children?: ReactNode;
};

const variants: Variants = {
  initial: { opacity: 0, filter: 'blur(6px)' },
  animate: { opacity: 1, filter: 'blur(0px)' },
  exit: (isActive: boolean) => (isActive ? {} : { opacity: 0, filter: 'blur(6px)' }),
};

const reducedVariants: Variants = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: (isActive: boolean) => (isActive ? {} : { opacity: 0 }),
};

/** A list whose hover and focus background is one pill that glides from item to item. */
export function SharedLayoutBg({
  children,
  className,
  onMouseLeave,
  onBlur,
  pillClassName,
  pillContainerClassName,
  inset = 20,
  ...props
}: ISharedLayoutBgProps) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const uid = useId();
  const reduce = useReducedMotion();

  const items = Children.toArray(children)
    .filter(isValidElement<TItemProps>)
    .map((item) => {
      const key = String(item.key);
      return cloneElement(
        item,
        {
          key,
          className: cn('relative', item.props.className),
          onMouseEnter: (event: MouseEvent<HTMLElement>) => {
            item.props.onMouseEnter?.(event);
            setActiveId(key);
          },
          onFocus: (event: FocusEvent<HTMLElement>) => {
            item.props.onFocus?.(event);
            setActiveId(key);
          },
        },
        <>
          <AnimatePresence custom={activeId !== null}>
            {activeId === null ? null : (
              <motion.div
                variants={reduce ? reducedVariants : variants}
                initial="initial"
                animate="animate"
                exit="exit"
                custom={activeId !== null}
                className={cn('pointer-events-none absolute inset-y-0', pillContainerClassName)}
                style={{ left: -inset, right: -inset }}
              >
                {activeId === key ? (
                  <motion.div
                    layoutId={`shared-bg-${uid}`}
                    transition={reduce ? { duration: 0 } : SPRING_LAYOUT}
                    className={cn(
                      'pointer-events-none size-full rounded-2xl bg-fill-pill-hover',
                      pillClassName
                    )}
                  />
                ) : null}
              </motion.div>
            )}
          </AnimatePresence>
          <div className="relative z-10">{item.props.children}</div>
        </>
      );
    });

  return (
    <motion.div
      {...props}
      layoutRoot
      onMouseLeave={(event) => {
        if (!event.currentTarget.contains(document.activeElement)) setActiveId(null);
        onMouseLeave?.(event);
      }}
      onBlur={(event) => {
        const next = event.relatedTarget;
        const within = next instanceof Node && event.currentTarget.contains(next);
        if (!within && !event.currentTarget.matches(':hover')) setActiveId(null);
        onBlur?.(event);
      }}
      className={cn('flex w-full flex-col', className)}
    >
      {items}
    </motion.div>
  );
}
