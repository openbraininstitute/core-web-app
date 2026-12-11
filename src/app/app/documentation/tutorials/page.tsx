import { connection } from 'next/server';

import { HelpLayout } from '@/ui/layouts/help-layout';
import TutorialSection from '@/ui/segments/help/tutorials';

import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'All Tutorials',
  description: 'Explore all available tutorials to enhance your skills and knowledge.',
};

export default async function Page() {
  await connection();
  return (
    <HelpLayout>
      <TutorialSection />
    </HelpLayout>
  );
}
