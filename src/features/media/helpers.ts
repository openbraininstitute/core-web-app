import { MEDIA_LOCAL_PATH, MEDIA_ORIGIN } from '@/features/media/constants';
import manifest from '@/features/media/manifest.json';

import type { TMediaName } from '@/features/media/types';

/**
 * Builds the URL of a media file from its name and hash.
 *
 * @param name - Path under `public/media/`, such as `learn/b.png`.
 * @param hash - The file's hash from `manifest.json`.
 * @param isLocal - `true` to point to the copy in `public/media/`.
 * @returns `/media/<name>` when `isLocal`, `<MEDIA_ORIGIN>/<hash>/<name>` otherwise.
 *
 * @example
 * buildMediaUrl('learn/b.png', '3e23e8160039594a', false);
 * // 'https://media.openbraininstitute.org/3e23e8160039594a/learn/b.png'
 */
export const buildMediaUrl = (name: string, hash: string, isLocal: boolean) =>
  isLocal ? `${MEDIA_LOCAL_PATH}/${name}` : `${MEDIA_ORIGIN}/${hash}/${name}`;

/**
 * URL of a file listed in `manifest.json`.
 *
 * @param name - Path under `public/media/`, such as `learn/neuron.avif`.
 * @returns `/media/<name>` in `pnpm dev`, the CDN URL with the file's hash everywhere else.
 * @throws {Error} When `manifest.json` does not list `name`.
 *
 * @example
 * <img src={mediaUrl('learn/neuron.avif')} alt="A neuron" />
 */
export const mediaUrl = (name: TMediaName) => {
  const hash: string | undefined = (manifest as Record<string, string>)[name];
  if (!hash) throw new Error(`${name} is not in src/features/media/manifest.json`);
  return buildMediaUrl(name, hash, process.env.NODE_ENV === 'development');
};
