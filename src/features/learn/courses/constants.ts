/** The courses' fixed values shown on the Learn page. */

import type { TFocus } from '@/features/learn/courses/components/mini-figure';

/**
 * The courses whose small picture on the left is their own figure, live, and which part of it:
 * brain modeling's mouse brain, the middle of the three (see trioSlot in Wet3D: at the 600px it is
 * laid out at, the row is 209px tall and the brains' middle 69px down); the electrical physics
 * course's membrane, a stretch of it from the middle. The rest keep their picture.
 */
export const MINI_FOCUS: Record<string, TFocus> = {
  // 120px of the 600 across, centred 67px down: down to 127px, short of the labels under it at ~130
  'brain-modeling': { x: 0.5, y: 0.32, span: 0.2 },
  'brain-modeling-kids': { x: 0.5, y: 0.32, span: 0.2 },
  'electrical-physics': { x: 0.5, y: 0.5, span: 0.32 },
  // the cell, on the left of its choices
  'mtype-game': { x: 0.27, y: 0.5, span: 0.55 },
};

/** The rest: the middle half of their figure. */
export const MINI_FOCUS_DEFAULT: TFocus = { x: 0.5, y: 0.5, span: 0.5 };
