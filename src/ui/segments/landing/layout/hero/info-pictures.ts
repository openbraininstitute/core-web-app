/** Supplied page illustrations open first; automatic rotation only uses artwork with drawings. */
const PAGE_ARTWORKS: Readonly<Record<string, string>> = {
  about: '/static/hexa-tiles/info/about-v2-59900678ac26.webp',
  contact: '/static/hexa-tiles/info/contact-v2-8ce318ce809f.webp',
  features: '/static/hexa-tiles/info/features-v2-399cdae7cdbb.webp',
  mission: '/static/hexa-tiles/info/mission-v2-d8b1291d67a6.webp',
  news: '/static/hexa-tiles/info/news-v2-9ec2173f4f82.webp',
  pricing: '/static/hexa-tiles/info/pricing-v2-6cf374f0c513.webp',
  privacy: '/static/hexa-tiles/info/privacy-v2-84e093554852.webp',
  team: '/static/hexa-tiles/info/team-v2-00858f78ec82.webp',
  'the-real-digital-brain-story':
    '/static/hexa-tiles/info/the-real-digital-brain-story-v2-dc882dd444f0.webp',
};

export const INFO_PICTURES: ReadonlyArray<{ src: string; w?: number; full?: boolean }> = [
  ...Object.values(PAGE_ARTWORKS).map((src) => ({ src, full: true })),
  // Keep the earlier illustrated versions as alternatives; plain model pictures are excluded.
  ...['about', 'contact', 'features', 'mission', 'news', 'pricing', 'privacy'].map((page) => ({
    src: `/static/hexa-tiles/info/${page}.webp`,
    full: true,
  })),
];

/** Known pages always open on their own illustration; other pages choose from the illustrated pool. */
export function pagePicture(slug: string, placeholder: number): number {
  const index = Object.keys(PAGE_ARTWORKS).indexOf(slug);
  return index < 0 ? placeholder : index;
}
