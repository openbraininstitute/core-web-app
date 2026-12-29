import { match, P } from 'ts-pattern';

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

/**
 * URL of a file given by its local path, the form content files and the landing code store.
 *
 * @param path - `/media/<name>` for a file in `public/media/`, or any other path or URL.
 * @returns `mediaUrl(<name>)` for a `/media/` path, `path` unchanged otherwise.
 * @throws {Error} When `path` starts with `/media/` and `manifest.json` does not list its name.
 *
 * @example
 * mediaPathUrl('/media/website/landing/fly-brain.jpg');
 * // 'https://media.openbraininstitute.org/<hash>/website/landing/fly-brain.jpg'
 * mediaPathUrl('/images/obi_logo.svg'); // '/images/obi_logo.svg'
 */
export const mediaPathUrl = (path: string) =>
  path.startsWith(`${MEDIA_LOCAL_PATH}/`)
    ? mediaUrl(path.slice(MEDIA_LOCAL_PATH.length + 1) as TMediaName)
    : path;

/**
 * Copy of a JSON value with every string passed through {@link mediaPathUrl}.
 *
 * @param value - Parsed JSON, such as a content file.
 * @returns The same shape, each `/media/<name>` string replaced by its URL.
 * @throws {Error} When a `/media/` string names a file that `manifest.json` does not list.
 *
 * @example
 * withMediaUrls({ imageURL: '/media/website/images/a.jpg', title: 'A' });
 * // { imageURL: 'https://media.openbraininstitute.org/<hash>/website/images/a.jpg', title: 'A' }
 */
export function withMediaUrls<T>(value: T): T {
  return match(value as unknown)
    .with(P.string, mediaPathUrl)
    .with(P.array(), (list) => list.map(withMediaUrls))
    .with(
      P.when((item): item is object => typeof item === 'object' && item !== null),
      (object) =>
        Object.fromEntries(Object.entries(object).map(([key, item]) => [key, withMediaUrls(item)]))
    )
    .otherwise(() => value) as T;
}
