import { notFound } from 'next/navigation';

import { config } from '@/config';
import { getAllFlags, learnFlag, learnHiddenCoursesFlag } from '@/features/feature-flags';
import { getLearnCourse, learnHome } from '@/features/learn/courses/catalogue';
import { CourseDeck } from '@/features/learn/courses/components/course-deck';
import InlineScript from '@/features/learn/courses/components/inline-script';
import Settings from '@/features/learn/courses/components/settings';
import SiteBar from '@/features/learn/courses/components/site-bar';
import { SETTINGS_SCRIPT } from '@/features/learn/courses/settings';

import type { Metadata } from 'next';

import '@/styles/learn.css';

type Props = {
  params: Promise<{ courseId: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const course = getLearnCourse((await params).courseId);
  return { title: course ? `${course.title} · Learn` : 'Learn' };
}

/** A Learn course, full screen, outside the project's chrome. */
export default async function Page({ params, searchParams }: Props) {
  const [{ courseId }, { from, slide }] = await Promise.all([params, searchParams]);
  const course = getLearnCourse(courseId);
  if (!course) notFound();
  const flags = await getAllFlags();
  if (!flags[learnFlag.key] || flags[learnHiddenCoursesFlag.key].includes(course.id)) notFound();

  const home = learnHome(config.ROOT_ROUTE, from);
  const startAt = Math.max(0, Math.min(course.slides.length - 1, Number(slide) - 1 || 0));

  return (
    <div
      data-learn-root
      // the inline script puts the saved settings on this element before React hydrates
      suppressHydrationWarning
      className="learn-root"
      data-course-style={course.style}
    >
      <InlineScript html={SETTINGS_SCRIPT} />
      <SiteBar home={home} />
      <Settings />
      <CourseDeck courseId={course.id} home={home} startAt={startAt} />
    </div>
  );
}
