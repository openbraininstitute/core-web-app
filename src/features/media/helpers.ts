import { MEDIA_LOCAL_ROOT, MEDIA_ORIGIN } from '@/features/media/constants';
import manifest from '@/features/media/manifest.json';

import type { TMediaName } from '@/features/media/types';

export const toMediaUrl = (name: string, hash: string, isLocal: boolean) =>
  isLocal ? `${MEDIA_LOCAL_ROOT}/${name}` : `${MEDIA_ORIGIN}/${hash}/${name}`;

export const mediaUrl = (name: TMediaName) =>
  toMediaUrl(name, manifest[name], process.env.NODE_ENV === 'development');
