/**
 * The courses with a figure of their own, and each one's steps: a slide names
 * its figure `<course>:<step>` — `python:loops` — and the one figure for that
 * course carries on from slide to slide.
 */

import { COMPARTMENTAL_STEPS } from './figures/compartmental/figure';
import { ELEC_STEPS } from './figures/elec/figure';
import { JAXLEY_STEPS } from './figures/jaxley/figure';
import { MTYPE_STEPS } from './figures/mtypes/figure';
import { PHYSICS_STEPS } from './figures/physics/figure';
import { PHYSICS2_STEPS } from './figures/physics2/figure';
import { PLATFORM_STEPS } from './figures/platform/figure';
import { PYTHON_STEPS } from './figures/python/figure';
import { SDK_STEPS } from './figures/sdk/figure';
import { TM_STEPS } from './figures/tm/figure';
import { TRANSMITTER_STEPS } from './figures/transmitters/figure';
import { VALIDATION_STEPS } from './figures/validation/figure';

const COURSE_STEPS = {
  python: PYTHON_STEPS,
  sdk: SDK_STEPS,
  physics: PHYSICS_STEPS,
  physics2: PHYSICS2_STEPS,
  jaxley: JAXLEY_STEPS,
  platform: PLATFORM_STEPS,
  elec: ELEC_STEPS,
  transmitters: TRANSMITTER_STEPS,
  validation: VALIDATION_STEPS,
  mtypes: MTYPE_STEPS,
  compartmental: COMPARTMENTAL_STEPS,
  tm: TM_STEPS,
} as const;

type TCourseId = keyof typeof COURSE_STEPS;
/** A slide's course figure: its course, and its step there. */
export type TCourseWidget = {
  [K in TCourseId]: `${K}:${(typeof COURSE_STEPS)[K][number]}`;
}[TCourseId];

export const isCourseWidget = (w: unknown): w is TCourseWidget => {
  if (typeof w !== 'string') return false;
  const [course, step] = w.split(':');
  const steps = (COURSE_STEPS as Record<string, readonly string[]>)[course];
  return !!steps && steps.includes(step);
};
