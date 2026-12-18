import { MEDIA_LOCAL_ROOT, MEDIA_ORIGIN } from '@/features/media/constants';
import manifest from '@/features/media/manifest.json';

import type { TMediaName } from '@/features/media/types';

/**
 * Builds the URL of a media file.
 *
 * @param name - Path under `public/media/`, such as `learn/b.png`.
 * @param hash - The file's hash from `manifest.json`.
 * @param isLocal - `true` to point to the copy in `public/media/`.
 * @returns `/media/<name>` when `isLocal`, `<MEDIA_ORIGIN>/<hash>/<name>` otherwise.
 *
 * @example
 * toMediaUrl('learn/b.png', '3e23e8160039594a', false);
 * // 'https://media.openbraininstitute.org/3e23e8160039594a/learn/b.png'
 */
export const toMediaUrl = (name: string, hash: string, isLocal: boolean) =>
  isLocal ? `${MEDIA_LOCAL_ROOT}/${name}` : `${MEDIA_ORIGIN}/${hash}/${name}`;

/**
 * URL of a file listed in `manifest.json`.
 *
 * @param name - Path under `public/media/`. TypeScript refuses a name the manifest does not list.
 * @returns `/media/<name>` in `pnpm dev`, the CDN URL with the file's hash everywhere else.
 */
export const mediaUrl = (name: TMediaName) =>
  toMediaUrl(name, manifest[name], process.env.NODE_ENV === 'development');
