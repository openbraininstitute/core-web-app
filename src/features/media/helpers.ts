import { MEDIA_LOCAL_ROOT, MEDIA_ORIGIN } from '@/features/media/constants';
import manifest from '@/features/media/manifest.json';

import type { TMediaName } from '@/features/media/types';

/** `/media/<name>` when local, `<MEDIA_ORIGIN>/<hash>/<name>` otherwise. */
export const toMediaUrl = (name: string, hash: string, isLocal: boolean) =>
  isLocal ? `${MEDIA_LOCAL_ROOT}/${name}` : `${MEDIA_ORIGIN}/${hash}/${name}`;

/** URL of a file in `manifest.json`: `public/media/` in `pnpm dev`, the CDN in a build. */
export const mediaUrl = (name: TMediaName) =>
  toMediaUrl(name, manifest[name], process.env.NODE_ENV === 'development');
