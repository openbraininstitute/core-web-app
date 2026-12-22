import { connection } from 'next/server';

import { InvitationErrorDialog } from '@/ui/segments/invites/error-dialog';
import { BrainsLanding } from '@/ui/segments/landing/brains-landing';
import { LandingFirstPaint } from '@/ui/segments/landing/landing-first-paint';
import { generateWebsiteMetadata } from '@/ui/segments/landing/metadata/metadata';
import { OrganizationJsonLd } from '@/ui/segments/landing/organization-json-ld';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const metadata = await generateWebsiteMetadata('/');
  return metadata;
}

/** The platform's landing: the Fly brain walkthrough, in place of the marketing home page. */
export default async function RootPage({
  searchParams,
}: {
  searchParams: Promise<{ errorcode?: string; original_code?: string; description?: string }>;
}) {
  await connection();
  const { errorcode, original_code: originalCode, description } = await searchParams;
  return (
    <>
      <OrganizationJsonLd />
      <LandingFirstPaint />
      <BrainsLanding />
      {errorcode && <InvitationErrorDialog error={{ errorcode, originalCode, description }} />}
    </>
  );
}
