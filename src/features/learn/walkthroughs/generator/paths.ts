import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { MEDIA_DIR } from '../../../../../scripts/media/sync.mjs';
import { IMAGE_ROOT } from '../constants.ts';

const here = fileURLToPath(new URL('.', import.meta.url));

/** The app's root folder, the one with `package.json` and `public/`. */
export const ROOT = join(here, '../../../../..');
/** The walkthroughs feature folder, `src/features/learn/walkthroughs/`. */
export const WALKTHROUGHS_DIR = join(here, '..');
/** The folder of the YAML spec files that authors write. */
export const SPECS_DIR = join(WALKTHROUGHS_DIR, 'specs');
/** The folder of the JSON manifests that `generate` writes and Learn plays. */
export const GENERATED_DIR = join(WALKTHROUGHS_DIR, 'generated');
/** The folder of the AVIF screenshots in `public/media/`, one subfolder per walkthrough. */
export const IMAGES_DIR = join(MEDIA_DIR, IMAGE_ROOT);

/**
 * The local cache folder, outside the repository: `$XDG_CACHE_HOME/obi-walkthroughs`, or
 * `~/.cache/obi-walkthroughs`. It holds the browser profiles, the settings and the failure
 * screenshots.
 */
export const CACHE_DIR = join(
  process.env.XDG_CACHE_HOME ?? join(homedir(), '.cache'),
  'obi-walkthroughs'
);

/** The app's address when no `--url` is given. */
export const DEFAULT_URL = 'http://localhost:3000';

/**
 * Turns an app address into a folder name: its host and port, with every character other than a
 * letter, digit, `_`, `.` or `-` replaced by `_`.
 *
 * @param url - The app's address.
 * @returns The folder name, such as `localhost_3000`.
 * @throws A `TypeError` when `url` is not a valid URL.
 */
export const hostFolder = (url: string) => new URL(url).host.replace(/[^\w.-]/g, '_');

/**
 * Finds the browser profile folder of one app address, where its sign-in is kept.
 *
 * @param url - The app's address.
 * @returns The folder's path in the cache.
 * @throws A `TypeError` when `url` is not a valid URL.
 */
export const profileDir = (url: string) => join(CACHE_DIR, hostFolder(url), 'profile');
/**
 * Finds the settings file of one app address, where `login` saves the project to run in.
 *
 * @param url - The app's address.
 * @returns The file's path in the cache.
 * @throws A `TypeError` when `url` is not a valid URL.
 */
export const settingsFile = (url: string) => join(CACHE_DIR, hostFolder(url), 'settings.json');
/** The folder where a failed action saves a screenshot of the page, as `<id>-step<n>-action<n>.png`. */
export const FAILURES_DIR = join(CACHE_DIR, 'failures');

/**
 * Finds a walkthrough's spec file.
 *
 * @param id - The walkthrough's name, such as `browse-data`.
 * @returns The path of `specs/<id>.yaml`.
 */
export const specFile = (id: string) => join(SPECS_DIR, `${id}.yaml`);
/**
 * Finds a walkthrough's generated manifest.
 *
 * @param id - The walkthrough's name, such as `browse-data`.
 * @returns The path of `generated/<id>.json`.
 */
export const manifestFile = (id: string) => join(GENERATED_DIR, `${id}.json`);
