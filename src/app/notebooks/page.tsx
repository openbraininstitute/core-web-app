import { connection } from 'next/server';

import LandingPage from '@/ui/segments/landing';
import { generateWebsiteMetadata } from '@/ui/segments/landing/metadata/metadata';
import { EnumSection } from '@/ui/segments/landing/sections/sections';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const metadata = await generateWebsiteMetadata('notebooks');
  return metadata;
}

export default async function NotebooksPage() {
  await connection();
  return <LandingPage section={EnumSection.Notebooks} />;
}
