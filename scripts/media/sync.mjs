import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, extname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(fileURLToPath(import.meta.url), '../../..');
const MANIFEST_PATH = join(ROOT, 'src/features/media/manifest.json');
const NAME_PATTERN = /^[a-z0-9][a-z0-9._-]*(\/[a-z0-9][a-z0-9._-]*)*$/;
const HASH_LENGTH = 16;
const MAX_MEGABYTES = 20;
const CACHE_CONTROL = 'public, max-age=31536000, immutable';
const LIST_BUFFER_BYTES = 256 * 1024 * 1024;

const ContentType = {
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.json': 'application/json',
  '.mp4': 'video/mp4',
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.vtt': 'text/vtt',
  '.webm': 'video/webm',
  '.webp': 'image/webp',
};

/** CDN folder that pull requests upload to and preview builds read from. */
export const PREVIEW_FOLDER = 'preview';

/** The folder the media files live in, `public/media/`. */
export const MEDIA_DIR = join(ROOT, 'public/media');

function contentTypeOf(name) {
  const extension = extname(name);
  if (!Object.hasOwn(ContentType, extension)) {
    throw new Error(`${name}: add "${extension}" to ContentType in scripts/media/sync.mjs`);
  }
  return ContentType[extension];
}

function hashOf(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex').slice(0, HASH_LENGTH);
}

/**
 * Maps each file under `directory` to the first 16 hex characters of its SHA-256.
 *
 * Keys are `/`-separated paths relative to `directory`, sorted. Dot files and files in dot folders are skipped.
 *
 * @param {string} directory - Folder to read, `MEDIA_DIR` for the app.
 * @returns {Record<string, string>} Path to hash, `{}` when `directory` does not exist.
 * @throws {Error} When a name breaks the naming rule, the extension is not in `ContentType`,
 *   or the file is larger than 20 MB.
 *
 * @example
 * buildManifest(MEDIA_DIR); // { 'a.avif': 'ca978112ca1bbdca' } for a file `a.avif` holding "a"
 */
export function buildManifest(directory) {
  if (!existsSync(directory)) return {};

  const names = readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(directory, join(entry.parentPath, entry.name)).split(sep).join('/'))
    .filter((name) => !name.split('/').some((part) => part.startsWith('.')))
    .sort();

  return Object.fromEntries(
    names.map((name) => {
      if (!NAME_PATTERN.test(name)) {
        throw new Error(`${name}: use lowercase letters, digits, dots, dashes and underscores`);
      }
      contentTypeOf(name);
      const path = join(directory, name);
      if (statSync(path).size > MAX_MEGABYTES * 1024 * 1024) {
        throw new Error(`${name}: larger than ${MAX_MEGABYTES} MB, compress it first`);
      }
      return [name, hashOf(path)];
    })
  );
}

export function copyHashedFile(path, hash, directory) {
  const copy = join(directory, basename(path));
  copyFileSync(path, copy);
  if (hashOf(copy) !== hash) throw new Error(`${path}: changed during the upload, run it again`);
  return copy;
}

/** `manifest` command: writes the manifest of `public/media/` to `manifest.json`. */
export function writeManifest() {
  writeFileSync(MANIFEST_PATH, `${JSON.stringify(buildManifest(MEDIA_DIR), null, 2)}\n`);
}

function requireEnv(key) {
  const value = process.env[key];
  if (!value) throw new Error(`${key} is not set`);
  return value;
}

function az(args) {
  try {
    return execFileSync('az', args, {
      encoding: 'utf8',
      maxBuffer: LIST_BUFFER_BYTES,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch (error) {
    if (error.stderr?.includes('BlobAlreadyExists')) return null;
    process.stderr.write(error.stderr ?? '');
    throw error;
  }
}

/**
 * Sends the files the container lacks as `<prefix><hash>/<name>` for each prefix, overwrites none.
 *
 * @param {string[]} prefixes - `''` for the CDN root, `'preview/'` for the preview folder.
 */
function upload(prefixes) {
  const files = Object.entries(buildManifest(MEDIA_DIR));
  const blobs = prefixes.flatMap((prefix) =>
    files.map(([name, hash]) => ({ name, hash, blobName: `${prefix}${hash}/${name}` }))
  );
  if (blobs.length === 0) return;

  const target = [
    '--account-name',
    requireEnv('MEDIA_STORAGE_ACCOUNT'),
    '--container-name',
    requireEnv('MEDIA_CONTAINER'),
    '--auth-mode',
    'login',
  ];
  const listed = az([
    'storage',
    'blob',
    'list',
    ...target,
    '--num-results',
    '*',
    '--query',
    '[].name',
    '--output',
    'tsv',
  ]);
  const existing = new Set(listed.split('\n'));
  const missing = blobs.filter(({ blobName }) => !existing.has(blobName));

  const copies = mkdtempSync(join(tmpdir(), 'media-upload-'));
  let uploaded = 0;
  try {
    for (const { name, hash, blobName } of missing) {
      const result = az([
        'storage',
        'blob',
        'upload',
        ...target,
        '--file',
        copyHashedFile(join(MEDIA_DIR, name), hash, copies),
        '--name',
        blobName,
        '--content-type',
        contentTypeOf(name),
        '--content-cache-control',
        CACHE_CONTROL,
        '--overwrite',
        'false',
        '--only-show-errors',
      ]);
      if (result === null) continue;
      uploaded += 1;
      process.stdout.write(`uploaded ${blobName}\n`);
    }
  } finally {
    rmSync(copies, { recursive: true, force: true });
  }
  process.stdout.write(`${uploaded} uploaded, ${blobs.length - uploaded} already there\n`);
}

const Command = {
  manifest: writeManifest,
  upload: () => upload(['', `${PREVIEW_FOLDER}/`]),
  'upload-preview': () => upload([`${PREVIEW_FOLDER}/`]),
};

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const name = process.argv[2];
  if (!Object.hasOwn(Command, name ?? '')) {
    throw new Error(`usage: node scripts/media/sync.mjs ${Object.keys(Command).join('|')}`);
  }
  Command[name]();
}
