import { match } from 'ts-pattern';

import {
  MEDIA_LOCAL_PATH,
  MEDIA_ORIGIN,
  MEDIA_PREVIEW_FOLDER,
  MediaSource,
} from '@/features/media/constants';
import manifest from '@/features/media/manifest.json';

import type { TMediaName, TMediaSource } from '@/features/media/types';

/**
 * Builds the URL of a media file from its name, hash and source.
 *
 * @param name - Path under `public/media/`, such as `learn/b.png`.
 * @param hash - The file's hash from `manifest.json`.
 * @param source - `MediaSource.Local` for the copy in `public/media/`, `MediaSource.Preview`
 *   for the CDN's `preview/` folder, `MediaSource.Production` for the CDN root.
 * @returns `/media/<name>`, `<MEDIA_ORIGIN>/preview/<hash>/<name>` or `<MEDIA_ORIGIN>/<hash>/<name>`.
 *
 * @example
 * buildMediaUrl('learn/b.png', '3e23e8160039594a', MediaSource.Production);
 * // 'https://media.openbraininstitute.org/3e23e8160039594a/learn/b.png'
 */
export const buildMediaUrl = (name: string, hash: string, source: TMediaSource) =>
  match(source)
    .with(MediaSource.Local, () => `${MEDIA_LOCAL_PATH}/${name}`)
    .with(MediaSource.Preview, () => `${MEDIA_ORIGIN}/${MEDIA_PREVIEW_FOLDER}/${hash}/${name}`)
    .with(MediaSource.Production, () => `${MEDIA_ORIGIN}/${hash}/${name}`)
    .exhaustive();

/**
 * URL of a file listed in `manifest.json`.
 *
 * @param name - Path under `public/media/`, such as `learn/neuron.avif`.
 * @returns `/media/<name>` in `pnpm dev`, the CDN's `preview/` copy in an Amplify preview build,
 *   the CDN root copy everywhere else.
 * @throws {Error} When `manifest.json` does not list `name`.
 *
 * @example
 * <img src={mediaUrl('learn/neuron.avif')} alt="A neuron" />
 */
export const mediaUrl = (name: TMediaName) => {
  const hash: string | undefined = (manifest as Record<string, string>)[name];
  if (!hash) throw new Error(`${name} is not in src/features/media/manifest.json`);
  const source =
    process.env.NODE_ENV === 'development'
      ? MediaSource.Local
      : ((process.env.MEDIA_SOURCE as TMediaSource | undefined) ?? MediaSource.Production);
  return buildMediaUrl(name, hash, source);
};
