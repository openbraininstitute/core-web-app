/**
 * @file A speed guard for the project pages. CI runs it after each build.
 *
 * It stops the build in two cases:
 * - a page loads too much JavaScript when it opens. Each page has its own limit in `PAGE_LIMITS`.
 * - a CSS rule with `:has()` makes the browser redo the styles of the whole page after every small
 *   change.
 *
 * So when a change makes a page heavy by mistake, we see it before our users do. The message says
 * which page or which rule it is, and what to do.
 *
 * @example
 * pnpm build && node scripts/ci/check-page-speed.mjs
 */

import { readdirSync, readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { gzipSync } from 'node:zlib';

const BUILD_DIR = '.next';
const CHUNKS_DIR = join(BUILD_DIR, 'static/chunks');
const PROJECT = '/app/virtual-lab/[virtualLabId]/[projectId]';

/** The most JavaScript a page may load at first, in KB after gzip. */
const PAGE_LIMITS = {
  [`${PROJECT}/(home)`]: 700,
  [`${PROJECT}/data/(browse)`]: 800,
  [`${PROJECT}/data/(browse)/browse/entity/[type]`]: 900,
  [`${PROJECT}/data/view/[type]/[id]/[section]`]: 820,
  [`${PROJECT}/workflows`]: 780,
  [`${PROJECT}/workflows/simulate/configure/[type]/[id]`]: 1450,
};

const SLOW_SELECTOR_HELP =
  'These rules make the browser restyle the whole page after every small change, because their :has() reads the style attribute or they end with *. Put a class or a data attribute on the element instead of group-has-* or [style]:';
const PAGE_LIMIT_HELP =
  'These pages load too much JavaScript at first. Load the new part with dynamic() when it is needed, or raise the limit in scripts/ci/check-page-speed.mjs:';

const ESCAPE_STRING_OR_COMMENT = /\\.|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\*[\s\S]*?\*\//g;

function endOfBracket(text, from) {
  let depth = 0;
  for (let at = from; at < text.length; at++) {
    if (text[at] === '(') depth++;
    if (text[at] === ')' && --depth === 0) return at;
  }
  return text.length;
}

function endOfSelector(text, from) {
  let depth = 0;
  for (let at = from; at < text.length; at++) {
    if (text[at] === '(') depth++;
    if (text[at] === ')' && --depth < 0) return at;
    if (text[at] === ',' && depth === 0) return at;
  }
  return text.length;
}

function restylesWholePage(selector) {
  return [...selector.matchAll(/:has(?=\()/g)].some(({ 0: has, index }) => {
    const end = endOfBracket(selector, index + has.length);
    const condition = selector.slice(index, end);
    const subject = selector.slice(end + 1, endOfSelector(selector, end + 1)).trimEnd();
    return /\[\s*style\s*[\]~|^$*=]/.test(condition) || /[\s>+~]\*$/.test(subject);
  });
}

/** The selectors whose `:has()` makes the browser restyle the whole page after a small change. */
export function findSlowSelectors(css) {
  const masked = css.replace(ESCAPE_STRING_OR_COMMENT, (text) => '_'.repeat(text.length));
  return [...masked.matchAll(/([^{};]+)[{};]/g)]
    .filter(([block, selector]) => block.endsWith('{') && restylesWholePage(selector))
    .map(({ 1: selector, index }) => css.slice(index, index + selector.length).trim());
}

/** The script files a page loads at first, read from the manifest Next writes for it. */
export function readPageScripts(manifest) {
  const page = {};
  runInNewContext(manifest, page);
  const files = Object.values(page.__RSC_MANIFEST).flatMap((entry) =>
    Object.values(entry.entryJSFiles).flat()
  );
  return [...new Set(files)];
}

function measurePage(page) {
  const manifest = join(BUILD_DIR, 'server/app', page, 'page_client-reference-manifest.js');
  const bytes = readPageScripts(readFileSync(manifest, 'utf8')).reduce(
    (total, file) => total + gzipSync(readFileSync(join(BUILD_DIR, file))).length,
    0
  );
  return Math.round(bytes / 1024);
}

function report(help, findings) {
  if (findings.length === 0) return;
  process.stderr.write(`\n${[help, ...findings].join('\n  ')}\n`);
  process.exitCode = 1;
}

function check() {
  const slowSelectors = readdirSync(CHUNKS_DIR)
    .filter((file) => file.endsWith('.css'))
    .flatMap((file) => findSlowSelectors(readFileSync(join(CHUNKS_DIR, file), 'utf8')));
  const pages = Object.entries(PAGE_LIMITS).map(([page, limit]) => {
    const size = measurePage(page);
    return { isTooBig: size > limit, line: `${page}: ${size} KB, limit ${limit} KB` };
  });

  process.stdout.write(`${pages.map(({ line }) => line).join('\n')}\n`);
  report(SLOW_SELECTOR_HELP, [...new Set(slowSelectors)]);
  report(
    PAGE_LIMIT_HELP,
    pages.filter(({ isTooBig }) => isTooBig).map(({ line }) => line)
  );
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) check();
