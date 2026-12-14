import {
  getEmailContent,
  getFoundationsLinks,
  getFoundationsText,
  getMembers,
  getMissionDownload,
  getMultipleMember,
  getPortalsList,
  getPortalsTitle,
  getPricingFeatures,
  getVirtualLabsBlocks,
} from '@/content/website/content';
import { WidgetCompanyMembers } from '@/ui/segments/landing/widgets/company-members/company-members';
import { WidgetContributorsPanel } from '@/ui/segments/landing/widgets/contributors-panel/contributors-panel';
import { WidgetEmail } from '@/ui/segments/landing/widgets/email/email';
import { WidgetMissionStatement } from '@/ui/segments/landing/widgets/mission-statement/mission-statement';
import WidgetMultipleMember from '@/ui/segments/landing/widgets/multiple-member/multiple-member';
import { WidgetOurFoundations } from '@/ui/segments/landing/widgets/our-foundations/our-foundations';
import { WidgetPortalsPanel } from '@/ui/segments/landing/widgets/portals-panel/portals-panel';
import WidgetPriceList from '@/ui/segments/landing/widgets/price-list/price-list';
import { WidgetVirtualLabsPanel } from '@/ui/segments/landing/widgets/virtual-labs-panel/virtual-labs-panel';

import ViewError from '../error';

import type { EmailType } from '@/services/sanity/api/get-email-content';
import type { ContentForRichTextWidget } from '@/services/sanity/types/rtf-content';

interface SanityContentWidgetProps {
  value: ContentForRichTextWidget;
  sectionSlug?: string;
}

export default async function SanityContentWidget({
  value,
  sectionSlug,
}: SanityContentWidgetProps) {
  switch (value.name) {
    case 'downloadButton': {
      const data = await getMissionDownload();
      return <WidgetMissionStatement data={data} />;
    }
    case 'tripleBloc': {
      const data = await getVirtualLabsBlocks();
      return <WidgetVirtualLabsPanel data={data} compact={sectionSlug === 'mission'} />;
    }
    case 'highlight': {
      const [text, links] = await Promise.all([getFoundationsText(), getFoundationsLinks()]);
      return <WidgetOurFoundations text={text} links={links} />;
    }
    case 'portalGrid': {
      const [title, list] = await Promise.all([getPortalsTitle(), getPortalsList()]);
      return <WidgetPortalsPanel title={title} list={list} />;
    }
    case 'contributors':
      return <WidgetContributorsPanel />;
    // The Team section presents the group photo without individual profiles.
    case 'memberTeam':
      return null;
    case 'memberBoard':
    case 'memberExecutiveBoard': {
      const data = await getMembers();
      return <WidgetCompanyMembers group={value.name} data={data} />;
    }
    case 'supportEmailButton':
    case 'infoEmailButton': {
      const data = await getEmailContent(value.name as EmailType);
      return (
        <WidgetEmail
          data={data}
          testId={
            value.name === 'supportEmailButton' ? 'contact-email-support' : 'contact-email-general'
          }
        />
      );
    }
    case 'itemPriceList': {
      const data = await getPricingFeatures();
      return <WidgetPriceList data={data} />;
    }
    case 'multipleMember': {
      const data = await getMultipleMember();
      return <WidgetMultipleMember data={data} />;
    }
    default:
      return (
        <ViewError>
          Unknown widget{' '}
          <code>
            <strong>{value.name}</strong>
          </code>
        </ViewError>
      );
  }
}
