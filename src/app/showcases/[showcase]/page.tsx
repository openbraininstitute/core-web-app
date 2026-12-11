import { notFound } from 'next/navigation';
import { connection } from 'next/server';

import { getShowcase } from '@/content/website/content';
import ShowcaseDetailLayout from '@/ui/segments/landing/layout/showcase-detail';
import { SanityShowcaseSchema } from '@/ui/segments/reports/obi-showcases/types';

import ShowcaseDetailContent from './ShowcaseDetailContent';

import type { ServerSideComponentProp } from '@/types/common';
import type { SanityShowcaseType } from '@/ui/segments/reports/obi-showcases/types';

export default async function ShowcaseDetailPage({
  params: promisedParams,
}: ServerSideComponentProp<{ showcase: string }, { section?: string }>) {
  await connection();
  const params = await promisedParams;
  const slug = decodeURIComponent(params.showcase);

  const rawData = await getShowcase(slug);

  if (!rawData) {
    notFound();
  }

  const validationResult = SanityShowcaseSchema.safeParse(rawData);

  let project: SanityShowcaseType;
  if (!validationResult.success) {
    project = rawData as SanityShowcaseType;
  } else {
    project = validationResult.data;
  }

  return (
    <ShowcaseDetailLayout>
      <ShowcaseDetailContent project={project} />
    </ShowcaseDetailLayout>
  );
}
