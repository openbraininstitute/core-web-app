import { redirect } from 'next/navigation';

import { config } from '@/config';
import { learnPagePath } from '@/features/learn/courses/catalogue';
import { getSearchParam } from '@/utils/getSearchParams';

/** Help's sections that live on in Learn; the rest are gone, and land on Learn's first section. */
const MOVED = ['tutorials', 'glossary'];

export const dynamic = 'force-dynamic';

/** Help is in Learn now: an old link to one of its sections opens that section there. */
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ virtualLabId: string; projectId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ virtualLabId, projectId }, query] = await Promise.all([params, searchParams]);
  const section = getSearchParam(query, 'section');
  const to = new URLSearchParams();
  if (section && MOVED.includes(section)) to.set('section', section);
  const learn = learnPagePath(config.ROOT_ROUTE, virtualLabId, projectId);
  redirect(to.size ? `${learn}?${to}` : learn);
}
