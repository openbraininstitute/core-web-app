import { mediaPathUrl } from '@/features/media/helpers';

import manifest from './optimized-media.json';

type Variant = 'preview' | 'full' | 'chapter' | 'poster' | 'mobile';
type MediaEntry = { src: string; bytes: number; originalBytes: number };
const media: Record<string, Partial<Record<Variant, MediaEntry>>> = manifest;

/** Content-addressed URLs can be cached for a year without serving stale replacements. */
export function optimizedMedia(source: string, variant: Variant = 'chapter'): string {
  const key = source.split('?')[0];
  const entry = media[key]?.[variant];
  return mediaPathUrl(entry ? entry.src : source);
}
