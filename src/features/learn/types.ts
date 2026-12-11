import type { CATEGORIES, LEARN_SECTIONS } from '@/features/learn/constants';

/** One of the Learn page's tiles: a section, or one still to come. */
export type TLearnCategory = (typeof CATEGORIES)[number];

/** A Learn section with something in it, as `?section=` names it. */
export type TLearnSection = (typeof LEARN_SECTIONS)[number];
