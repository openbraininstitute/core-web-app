'use client';

import { useCallback, useState } from 'react';

import { CourseStyle, getLearnCourse, learnCoursePath } from '@/features/learn/courses/catalogue';
import { Buddy } from '@/features/learn/courses/components/buddy';
import { recordSlide } from '@/features/learn/courses/progress';
import Walkthrough from '@/features/learn/courses/walkthrough/walkthrough';

/** A course's slides, full screen, keeping the learner's place as they go. */
export function CourseDeck({
  courseId,
  home,
  startAt,
}: {
  courseId: string;
  home: string;
  startAt: number;
}) {
  const deck = getLearnCourse(courseId);
  const slides = deck?.slides ?? [];
  const [shown, setShown] = useState(startAt);
  const onSlide = useCallback(
    (index: number) => {
      setShown(index);
      recordSlide(courseId, index, slides.length);
    },
    [courseId, slides.length]
  );
  // a closing slide's link: to another course, leading back to the Learn page with that one chosen;
  // or, naming none, to the Learn page itself
  const ctaHref = useCallback(
    (course?: string) => {
      if (!course) return home;
      const learnPage = home.split('?')[0];
      return learnCoursePath(
        course,
        learnPage.endsWith('/learn') ? `${learnPage}?course=${course}` : home
      );
    },
    [home]
  );

  return (
    <>
      <Walkthrough
        slides={slides}
        typewriter="titles"
        startAt={startAt}
        home={home}
        onSlide={onSlide}
        ctaHref={ctaHref}
        terms={deck?.terms}
      />
      {deck?.style === CourseStyle.Kids && (
        <Buddy index={shown} count={slides.length} line={slides[shown]?.buddy} />
      )}
    </>
  );
}
