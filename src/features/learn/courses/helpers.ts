import { learnCoursePath } from '@/features/learn/courses/catalogue';

import type { TCourseProgress, TLearnCourse } from '@/features/learn/courses/types';

/** Where a course's play button and Start button go: on where the learner left off, if they did. */
export function courseHref(
  course: TLearnCourse,
  progress: TCourseProgress | undefined,
  learnPath: string
) {
  const resume = progress && !progress.done ? progress.slide + 1 : undefined;
  return learnCoursePath(course.id, `${learnPath}?course=${course.id}`, resume);
}

/** How far through a course the learner has got, 0 to 1. */
export function courseShare(course: TLearnCourse, progress?: TCourseProgress) {
  if (!progress) return 0;
  return progress.done ? 1 : Math.min(1, (progress.furthest + 1) / course.slides.length);
}
