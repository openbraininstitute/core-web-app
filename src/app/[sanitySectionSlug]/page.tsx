import { notFound } from 'next/navigation';
import { connection } from 'next/server';

import LandingPage from '@/ui/segments/landing';
import { SECTIONS } from '@/ui/segments/landing/constants';
import { generateWebsiteMetadata } from '@/ui/segments/landing/metadata/metadata';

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
  const section = SECTIONS.find(({ slug }) => slug === `/${params.sanitySectionSlug}`);
  if (!section) notFound();

  return <LandingPage section={section.index} />;
}
