import type { TCourseStyle, TLearnLevel } from '@/features/learn/courses/catalogue';
import type { ISlideTerm } from '@/features/learn/courses/walkthrough/terms';
import type { ISlide } from '@/features/learn/courses/walkthrough/walkthrough';
/**
 * Where the learner is in each course. Kept in this browser's localStorage for now, until progress
 * has a home of its own on the platform.
 */
export type TCourseProgress = {
  /** The slide last shown, from 0. */
  slide: number;
  /** The furthest slide reached. */
  furthest: number;
  /** Whether the last slide has been reached. */
  done: boolean;
  /** When it was last opened, ms since the epoch. */
  at: number;
};

/** A course in Learn: for now, one deck of slides. */
export type TLearnCourse = {
  /** Its URL segment, and its key in the learner's progress. */
  id: string;
  title: string;
  level: TLearnLevel;
  description: string;
  slides: ISlide[];
  /** Not yet polished: listed apart, under "Rough / Misc". */
  rough?: boolean;
  /** The figure the Learn page shows of it, live: one of its slides' own. */
  preview: NonNullable<ISlide['widget']>;
  /** The terms its slides' titles explain, in pop-ups. */
  terms?: ISlideTerm[];
  /** Its own look, where it has one. */
  style?: TCourseStyle;
};
