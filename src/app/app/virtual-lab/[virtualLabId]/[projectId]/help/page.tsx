import { redirect } from 'next/navigation';

import { config } from '@/config';
import { learnPagePath } from '@/features/learn/catalogue';
import { getSearchParam } from '@/utils/getSearchParams';

/** Help's sections that live on in Learn; the rest are gone, and land on Learn's first section. */
const MOVED = ['tutorials', 'glossary', 'ai-tools'];

/** Help is in Learn now: an old link to one of its sections opens that section there. */
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ virtualLabId: string; projectId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { virtualLabId, projectId } = await params;
  const query = await searchParams;
  const section = getSearchParam(query, 'section');
  const tool = getSearchParam(query, 'tool');
  const to = new URLSearchParams();
  if (section && MOVED.includes(section)) to.set('section', section);
  if (section === 'ai-tools' && tool) to.set('tool', tool);
  const learn = learnPagePath(config.ROOT_ROUTE, virtualLabId, projectId);
  redirect(to.size ? `${learn}?${to}` : learn);
}
