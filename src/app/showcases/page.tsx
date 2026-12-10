import { connection } from 'next/server';

import LandingPage from '@/ui/segments/landing';
import { generateWebsiteMetadata } from '@/ui/segments/landing/metadata/metadata';
import { EnumSection } from '@/ui/segments/landing/sections/sections';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  return generateWebsiteMetadata('/showcases');
}

export default async function ShowcasesPage() {
  await connection();
  return <LandingPage section={EnumSection.Showcases} />;
}
