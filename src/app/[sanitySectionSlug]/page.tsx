import { connection } from 'next/server';

import LandingPage from '@/ui/segments/landing';
import { generateWebsiteMetadata } from '@/ui/segments/landing/metadata/metadata';
import { getSection } from '@/ui/segments/landing/utils';

import type { Metadata } from 'next';

export type ParamProps = {
  params: Promise<{ sanitySectionSlug: string }>;
};

export async function generateMetadata(props: ParamProps): Promise<Metadata> {
  const params = await props.params;
  const metadata = await generateWebsiteMetadata(params.sanitySectionSlug);
  return metadata;
}

export default async function SanityContentPage({
  params: promisedParams,
}: {
  params: Promise<{ sanitySectionSlug: string }>;
}) {
  await connection();
  const params = await promisedParams;
  const sanitySection = getSection(params.sanitySectionSlug);

  return <LandingPage section={sanitySection.index} />;
}
