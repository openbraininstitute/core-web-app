/**
 * @file A speed guard for the project pages. CI runs it after each build.
 *
 * It stops the build in two cases:
 * - a page loads too much JavaScript when it opens. Each page has its own limit in `PAGES`.
 * - a CSS rule with `:has()` makes the browser redo the styles of the whole page after every small
 *   change.
 *
 * So when a change makes a page heavy by mistake, we see it before our users do. The message says
 * which page or which rule it is, and what to do.
 *
 * What counts for a page is all the code it asks for before you click on anything: its own scripts,
 * React and Next.js, and the parts that load by themselves right after, like the table of a list.
 * When you add such a part to a page, add it to `PAGES` too. Some code does not count:
 * - a dialog, because it waits for your click
 * - the code of other pages, which Next.js loads ahead for the links you see
 * - the viewers of other types of data: the details page counts the one of a morphology only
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

/** The source file of each part that a page loads by itself, with `dynamic()` or `import()`. */
const Part = {
  Table: 'src/features/data-grid/renderers/aggrid/ag-grid-renderer.tsx',
  RowDetails: 'src/ui/segments/mini-detail-view/index.tsx',
  Atlas: 'src/features/brain-atlas-viewer/index.tsx',
  SmallAtlas: 'src/ui/segments/explore/mini-atlas.tsx',
  MorphologyViewer: 'src/features/entities/cell-morphology/detail-view.tsx',
  ModelPreview: 'src/features/scan-config/components/model-preview/index.tsx',
  ErrorReplay: 'node_modules/@sentry/replay/',
};

const EVERY_PAGE = [Part.ErrorReplay];

/**
 * The pages to check. `limit` is the most JavaScript the page may load before a click, in KB after
 * gzip. `parts` are the parts it loads by itself, besides those of `EVERY_PAGE`.
 */
const PAGES = {
  [`${PROJECT}/(home)`]: { limit: 1000 },
  [`${PROJECT}/data/(browse)`]: { limit: 1470, parts: [Part.Atlas, Part.SmallAtlas] },
  [`${PROJECT}/data/(browse)/browse/entity/[type]`]: {
    limit: 2010,
    parts: [Part.Table, Part.SmallAtlas, Part.Atlas, Part.RowDetails],
  },
  [`${PROJECT}/data/view/[type]/[id]/[section]`]: { limit: 1480, parts: [Part.MorphologyViewer] },
  [`${PROJECT}/workflows`]: { limit: 1390, parts: [Part.Table] },
  [`${PROJECT}/workflows/simulate/configure/[type]/[id]`]: {
    limit: 3050,
    parts: [Part.ModelPreview],
  },
};

const SLOW_SELECTOR_HELP =
  'These rules make the browser restyle the whole page after every small change, because their :has() reads the style attribute or they end with *. Put a class or a data attribute on the element instead of group-has-* or [style]:';
const PAGE_LIMIT_HELP =
  'These pages load too much JavaScript before a click. Load the new part with dynamic() when it is needed, or raise the limit in scripts/ci/check-page-speed.mjs:';

const LAZY_PART = /\["static\/chunks\/[^\]]*\]/g;
const SOURCE_MAP = /sourceMappingURL=(\S+)\s*$/;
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

/** The scripts of a page and its layouts, read from the manifest Next writes for it. */
export function readPageScripts(manifest) {
  const page = {};
  runInNewContext(manifest, page);
  const files = Object.values(page.__RSC_MANIFEST).flatMap((entry) =>
    Object.values(entry.entryJSFiles).flat()
  );
  return [...new Set(files)];
}

/** The parts a script can load later, each as the list of its script files. */
export function readLazyParts(script) {
  return [...script.matchAll(LAZY_PART)].map(([files]) =>
    JSON.parse(files).filter((file) => file.endsWith('.js'))
  );
}

/**
 * All the scripts a page loads before a click: `scripts`, and those of the parts it loads by itself.
 *
 * Several parts can hold a source file, as a part that imports it holds it too. The one that adds
 * the least is the part of that file alone.
 *
 * @param scripts - the files the page starts with
 * @param parts - the source file of each part
 * @param build - reads the build: the `text` and the `size` of a script, and whether it `holds` a
 * source file
 * @throws when no script of the page has or loads one of the parts
 */
export function withParts(scripts, parts, build) {
  const loaded = new Set(scripts);
  for (const source of parts) {
    if ([...loaded].some((file) => build.holds(file, source))) continue;
    const [lightest] = [...loaded]
      .flatMap((file) => readLazyParts(build.text(file)))
      .filter((files) => files.some((file) => build.holds(file, source)))
      .map((files) => files.filter((file) => !loaded.has(file)))
      .sort((a, b) => sizeOf(a, build) - sizeOf(b, build));
    if (!lightest) {
      throw new Error(
        `The page does not load ${source}. If the file moved or the page no longer uses it, change PAGES in scripts/ci/check-page-speed.mjs. This check needs the source maps of the build.`
      );
    }
    for (const file of lightest) loaded.add(file);
  }
  return [...loaded];
}

function sizeOf(files, build) {
  return files.reduce((total, file) => total + build.size(file), 0);
}

function readBuild() {
  const text = memoize((file) => readFileSync(join(BUILD_DIR, file), 'utf8'));
  const sourceMap = memoize((file) => {
    const name = SOURCE_MAP.exec(text(file).slice(-300))?.[1];
    return name ? readFileSync(join(CHUNKS_DIR, name), 'utf8') : '';
  });
  return {
    text,
    size: memoize((file) => gzipSync(text(file)).length),
    holds: (file, source) => sourceMap(file).includes(source),
  };
}

function memoize(read) {
  const known = new Map();
  return (key) => {
    if (!known.has(key)) known.set(key, read(key));
    return known.get(key);
  };
}

function measurePage(page, parts, build) {
  const dir = join(BUILD_DIR, 'server/app', page);
  const { rootMainFiles } = JSON.parse(readFileSync(join(dir, 'page/build-manifest.json'), 'utf8'));
  const own = readPageScripts(readFileSync(join(dir, 'page_client-reference-manifest.js'), 'utf8'));
  return Math.round(sizeOf(withParts([...rootMainFiles, ...own], parts, build), build) / 1024);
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
  const build = readBuild();
  const pages = Object.entries(PAGES).map(([page, { limit, parts = [] }]) => {
    const size = measurePage(page, [...EVERY_PAGE, ...parts], build);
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
