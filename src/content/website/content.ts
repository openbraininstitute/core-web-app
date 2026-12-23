import { once } from 'es-toolkit';

import { withMediaUrls } from '@/features/media/helpers';
import { normalizePricingPlan } from '@/services/pricing/normalize-plan';

import { usesSanityContent, websiteSlug } from './sources';

import type { ContentForEmail, EmailType } from '@/services/sanity/api/get-email-content';
import type { ContentForHero } from '@/services/sanity/api/get-hero-content';
import type { ContentForRichText } from '@/services/sanity/types/rtf-content';

/** Local content snapshots are lazy loaded on the server; the browser does not receive the whole website. */
type PageContent = { hero: ContentForHero; content: ContentForRichText };
const pages = once(async () =>
  withMediaUrls((await import('./pages.json')).default as unknown as Record<string, PageContent>)
);

export async function getHeroContent(slug: string): Promise<ContentForHero> {
  if (usesSanityContent(slug))
    return (await import('@/services/sanity/api/get-hero-content')).getHeroContent(slug);
  const page = (await pages())[websiteSlug(slug)];
  if (!page) throw new Error(`Missing local website page: ${slug}`);
  return page.hero;
}

export async function getRTFContent(slug: string): Promise<ContentForRichText> {
  if (usesSanityContent(slug))
    return (await import('@/services/sanity/api/get-rtf-content')).getRTFContent(slug);
  const page = (await pages())[websiteSlug(slug)];
  if (!page) throw new Error(`Missing local website page: ${slug}`);
  return page.content;
}

interface WidgetContent {
  getMissionDownload: Awaited<
    ReturnType<typeof import('@/services/sanity/api/get-mission-download').getMissionDownload>
  >;
  getVirtualLabsBlocks: Awaited<
    ReturnType<typeof import('@/services/sanity/api/get-virtual-labs-content').getVirtualLabsBlocks>
  >;
  getFoundationsText: Awaited<
    ReturnType<typeof import('@/services/sanity/api/get-foundations-content').getFoundationsText>
  >;
  getFoundationsLinks: Awaited<
    ReturnType<typeof import('@/services/sanity/api/get-foundations-content').getFoundationsLinks>
  >;
  getPortalsTitle: Awaited<
    ReturnType<typeof import('@/services/sanity/api/get-portals-content').getPortalsTitle>
  >;
  getPortalsList: Awaited<
    ReturnType<typeof import('@/services/sanity/api/get-portals-content').getPortalsList>
  >;
  getMembers: Awaited<ReturnType<typeof import('@/services/sanity/api/get-members').getMembers>>;
  getPricingFeatures: Awaited<
    ReturnType<typeof import('@/services/sanity/api/get-pricing-features').getPricingFeatures>
  >;
  getMultipleMember: Awaited<
    ReturnType<typeof import('@/services/sanity/api/get-multiple-member').getMultipleMember>
  >;
  emails: Record<EmailType, ContentForEmail | null>;
}
const widgets = once(async () =>
  withMediaUrls((await import('./widgets.json')).default as unknown as WidgetContent)
);

export async function getMissionDownload() {
  return (await widgets()).getMissionDownload;
}

export async function getVirtualLabsBlocks() {
  return (await widgets()).getVirtualLabsBlocks;
}

export async function getFoundationsText() {
  return (await widgets()).getFoundationsText;
}

export async function getFoundationsLinks() {
  return (await widgets()).getFoundationsLinks;
}

export async function getPortalsTitle() {
  return (await widgets()).getPortalsTitle;
}

export async function getPortalsList() {
  return (await widgets()).getPortalsList;
}

export async function getMembers() {
  return (await widgets()).getMembers;
}

export async function getPricingFeatures() {
  return (await widgets()).getPricingFeatures;
}

export async function getMultipleMember() {
  return (await widgets()).getMultipleMember;
}

export async function getEmailContent(type: EmailType) {
  return (await widgets()).emails[type];
}

export async function getFeaturesContent(): Promise<
  Awaited<
    ReturnType<typeof import('@/services/sanity/api/get-features-content').getFeaturesContent>
  >
> {
  return withMediaUrls((await import('./features.json')).default);
}
export async function getSinglePrices(): Promise<
  Awaited<ReturnType<typeof import('@/services/sanity/api/get-single-prices').getSinglePrices>>
> {
  return (await import('./pricing.json')).default.prices;
}
export async function getCreditsPacks(): Promise<
  Awaited<ReturnType<typeof import('@/services/sanity/api/get-credits-packs').getCreditsPacks>>
> {
  return (await import('./pricing.json')).default.creditsPacks;
}
export async function getPricingContent(): Promise<
  Awaited<ReturnType<typeof import('@/services/sanity/api/get-pricing-content').getPricingContent>>
> {
  return (await import('./pricing.json')).default.plans.map(normalizePricingPlan);
}
export async function getLocalMetadata(slug: string) {
  const metadata = withMediaUrls((await import('./metadata.json')).default);
  return metadata[websiteSlug(slug) as keyof typeof metadata] ?? null;
}
