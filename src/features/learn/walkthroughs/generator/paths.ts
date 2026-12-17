import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));

export const ROOT = join(here, '../../../../..');
export const WALKTHROUGHS_DIR = join(here, '..');
export const SPECS_DIR = join(WALKTHROUGHS_DIR, 'specs');
export const GENERATED_DIR = join(WALKTHROUGHS_DIR, 'generated');
export const IMAGES_DIR = join(ROOT, 'public/images/learn/walkthroughs');

export const CACHE_DIR = join(
  process.env.XDG_CACHE_HOME ?? join(homedir(), '.cache'),
  'obi-walkthroughs'
);

export const DEFAULT_URL = 'http://localhost:3000';

export const hostFolder = (url: string) => new URL(url).host.replace(/[^\w.-]/g, '_');

export const profileDir = (url: string) => join(CACHE_DIR, hostFolder(url), 'profile');
export const settingsFile = (url: string) => join(CACHE_DIR, hostFolder(url), 'settings.json');
export const FAILURES_DIR = join(CACHE_DIR, 'failures');

export const specFile = (id: string) => join(SPECS_DIR, `${id}.yaml`);
export const manifestFile = (id: string) => join(GENERATED_DIR, `${id}.json`);
