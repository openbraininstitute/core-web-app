import { getCreditsPacks, getPricingContent, getSinglePrices } from '@/content/website/content';
import { getNewsCount, getNewsList } from '@/services/sanity/api/get-news-list';
import { logError } from '@/utils/logger';

import { getSection } from '../utils';
import SectionFeatures from './section-features/section-features';
import SectionGeneric from './section-generic';
import SectionNews from './section-news/section-news';
import SectionPricing from './section-pricing/section-pricing';
import { EnumSection } from './sections';

import type { ReactNode } from 'react';

const NEWS_PAGE_SIZE = 10;

export default async function SectionRouter({
  section,
}: {
  section: EnumSection;
}): Promise<ReactNode> {
  switch (section) {
    case EnumSection.About:
    case EnumSection.Mission:
    case EnumSection.Team:
    case EnumSection.TermsAndConditions:
    case EnumSection.Financing:
    case EnumSection.PrivacyPolicy:
    case EnumSection.Story:
      return <SectionGeneric section={section} />;
    case EnumSection.Contact:
      // Contact email actions are shown directly in the hero.
      return null;
    case EnumSection.Pricing: {
      const [prices, creditsPacks, plans] = await Promise.all([
        getSinglePrices(),
        getCreditsPacks(),
        getPricingContent(),
      ]);
      return <SectionPricing prices={prices} creditsPacks={creditsPacks} plans={plans} />;
    }
    case EnumSection.News: {
      const [initialNews, totalCount] = await Promise.all([
        getNewsList(NEWS_PAGE_SIZE),
        getNewsCount(),
      ]);
      return <SectionNews initialNews={initialNews} totalCount={totalCount} />;
    }
    case EnumSection.Features:
      return <SectionFeatures />;
    default:
      logError('This slug has NOT been implemented yet!', getSection(section));
      return null;
  }
}
