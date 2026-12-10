import { Suspense } from 'react';

import { config } from '@/config';
import { getAllFlags, learnFlag } from '@/features/feature-flags';
import { LearnPage } from '@/features/learn/components/learn-page';
import { LEARN_COURSES, learnPagePath } from '@/features/learn/courses/catalogue';
import { GlossaryResults, GlossaryTerm } from '@/features/learn/glossary/components/glossary';
import {
  conferences,
  transmitterArticles,
  wwnRecordings,
  wwnUpcoming,
} from '@/features/learn/sources/feeds';
import { TUTORIALS } from '@/features/learn/tutorials/content';
import { obiOneWorkflows } from '@/features/learn/workflows/workflows';

import '@/styles/learn.css';

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ virtualLabId: string; projectId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ virtualLabId, projectId }, flags] = await Promise.all([params, getAllFlags()]);
  /** Learn is for everyone; its courses and the sections still being tried need the flag. */
  const dev = flags[learnFlag.key] === true;

  return (
    <LearnPage
      // every course: the page leaves off those Learn's settings hide, as they change
      courseIds={dev ? LEARN_COURSES.map((course) => course.id) : []}
      devSections={dev}
      learnPath={learnPagePath(config.ROOT_ROUTE, virtualLabId, projectId)}
      tutorials={TUTORIALS}
      // the glossary's list and term, each read from the URL behind its own boundary and rendered
      // from the cache: a search or another term re-renders that part only
      glossaryResults={
        <Suspense fallback={null}>
          <GlossaryResults searchParams={searchParams} />
        </Suspense>
      }
      glossaryTerm={
        <Suspense fallback={null}>
          <GlossaryTerm searchParams={searchParams} />
        </Suspense>
      }
      // and the outside sections' and the workflows', not waited for: each streams in when its
      // source answers, cached for an hour, and empty if it cannot be read in time; not asked for
      // at all without the flag, which leaves their sections out
      lectures={
        dev
          ? Promise.all([wwnRecordings(), wwnUpcoming()]).then(([recorded, upcoming]) => ({
              recorded,
              upcoming,
            }))
          : Promise.resolve({ recorded: [], upcoming: [] })
      }
      conferences={dev ? conferences() : Promise.resolve([])}
      articles={dev ? transmitterArticles() : Promise.resolve([])}
      workflows={dev ? obiOneWorkflows() : Promise.resolve({ configs: [], blocks: {} })}
    />
  );
}
