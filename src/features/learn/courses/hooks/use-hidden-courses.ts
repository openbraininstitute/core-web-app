import { useOptimistic, useTransition } from 'react';

import { useAppNotification } from '@/components/notification';
import { learnHiddenCoursesFlag, setFlag, useFlag } from '@/features/feature-flags';

/**
 * The courses the Learn page leaves off (the `learn-hidden-courses` flag), and a switch for one.
 * The switch shows at once (useOptimistic) and is saved in the flags' cookie; a failed save rolls back.
 */
export function useHiddenCourses() {
  const saved = useFlag(learnHiddenCoursesFlag.key);
  const [hidden, setHidden] = useOptimistic(saved);
  const [, startTransition] = useTransition();
  const { error } = useAppNotification();

  const showCourse = (id: string, on: boolean) =>
    startTransition(async () => {
      const next = on ? hidden.filter((other) => other !== id) : [...hidden, id];
      setHidden(next);
      try {
        await setFlag(learnHiddenCoursesFlag.key, next);
      } catch {
        error({ message: 'Could not save which courses show', placement: 'topRight' });
      }
    });

  return { hidden, showCourse };
}
