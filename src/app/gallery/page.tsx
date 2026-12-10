import { connection } from 'next/server';

import { getGalleryContent } from '@/content/website/content';
import GalleryPage from '@/ui/segments/gallery';

export default async function Page() {
  await connection();
  const galleryContent = await getGalleryContent();
  return <GalleryPage galleryContent={galleryContent} />;
}
