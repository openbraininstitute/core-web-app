import shared from '@/content/website/shared.json';

const INSTAGRAM_URL = 'https://www.instagram.com/openbraininstitute/';

const ORGANIZATION_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'ResearchOrganization',
  name: 'Open Brain Institute',
  alternateName: 'OBI',
  url: 'https://www.openbraininstitute.org',
  logo: 'https://www.openbraininstitute.org/images/obi-logo-square.jpg',
  address: {
    '@type': 'PostalAddress',
    streetAddress: 'Avenue du Tribunal-Fédéral 34',
    postalCode: '1005',
    addressLocality: 'Lausanne',
    addressRegion: 'VD',
    addressCountry: 'CH',
  },
  location: {
    '@type': 'Place',
    hasMap: 'https://maps.google.com/?cid=14363301585315690490',
  },
  sameAs: [...shared.socialMedia.map(({ url }) => url), INSTAGRAM_URL],
};

export function OrganizationJsonLd() {
  return (
    <script
      type="application/ld+json"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: static JSON-LD, `<` is escaped
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(ORGANIZATION_JSON_LD).replace(/</g, '\\u003c'),
      }}
    />
  );
}
