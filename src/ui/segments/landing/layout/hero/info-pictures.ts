import { mediaPathUrl } from '@/features/media/helpers';

/** Each page's own illustration, from the latest batch; a page opens on its own and the rotation goes through them all. */
const PAGE_ARTWORKS: Readonly<Record<string, string>> = {
  about: '/media/website/hexa-tiles/info/about-v2-59900678ac26.webp',
  contact: '/media/website/hexa-tiles/info/contact-v2-8ce318ce809f.webp',
  features: '/media/website/hexa-tiles/info/features-v2-399cdae7cdbb.webp',
  mission: '/media/website/hexa-tiles/info/mission-v2-d8b1291d67a6.webp',
  news: '/media/website/hexa-tiles/info/news-v2-9ec2173f4f82.webp',
  pricing: '/media/website/hexa-tiles/info/pricing-v2-6cf374f0c513.webp',
  privacy: '/media/website/hexa-tiles/info/privacy-v2-84e093554852.webp',
  team: '/media/website/hexa-tiles/info/team-v2-00858f78ec82.webp',
  'the-real-digital-brain-story':
    '/media/website/hexa-tiles/info/the-real-digital-brain-story-v2-dc882dd444f0.webp',
};

/** The rotation, desktop and phone: the latest batch alone (ExportImages_V2_261129, user), no earlier versions. */
export const INFO_PICTURES: ReadonlyArray<{ src: string; w?: number; full?: boolean }> =
  Object.values(PAGE_ARTWORKS).map((src) => ({ src: mediaPathUrl(src), full: true }));

/** Known pages always open on their own illustration; other pages choose from the illustrated pool. */
export function pagePicture(slug: string, placeholder: number): number {
  const index = Object.keys(PAGE_ARTWORKS).indexOf(slug);
  return index < 0 ? placeholder : index;
}
