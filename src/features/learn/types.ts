import type { LEARN_SECTIONS } from '@/features/learn/constants';

/** A Learn section with something in it, as `?section=` names it. */
export type TLearnSection = (typeof LEARN_SECTIONS)[number];
