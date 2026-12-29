import { describe, expect, it } from 'vitest';

import {
  findSlowSelectors,
  readLazyParts,
  readPageScripts,
  withParts,
} from '../../../scripts/ci/check-page-speed.mjs';

const rule = (selector: string) => `.a{color:red}${selector}{color:blue}`;

describe('findSlowSelectors', () => {
  it.each([
    String.raw`.group-has-checked\:bg-primary-6:is(:where(.group):has(:checked) *)`,
    String.raw`.page\:mt-0:has(.tabs:not([style*="display: none"] *))>#body`,
    '.card:has([style])',
    '.card:has(.open) *',
    '.card:has(.open)>*',
    '.a,.card:has(.open) .b *,.c',
  ])('finds %s', (selector) => {
    expect(findSlowSelectors(rule(selector))).toEqual([selector]);
  });

  it.each([
    '.card:has(.open) .title',
    '.card:has(*)',
    '.card:has(> .open)',
    '.card:has([data-style])',
    '.card:has(.open),.b *',
    ':is(.card:has(.open) .b,.c *)',
    '.card *',
    String.raw`.content-\[\'\:has\(a\)_\*\'\]`,
  ])('leaves %s alone', (selector) => {
    expect(findSlowSelectors(rule(selector))).toEqual([]);
  });

  it('looks inside media queries and not inside comments, strings and data', () => {
    const css = `/* .x:has(a) * { */ .y{background:url(data:image/png;base64,AA==);content:":has(a) *{"}
      @media (min-width: 1px){.z:has(a) *{color:red}}`;
    expect(findSlowSelectors(css)).toEqual(['.z:has(a) *']);
  });
});

describe('readPageScripts', () => {
  it('lists each script of the page and its layouts once', () => {
    const manifest = `globalThis.__RSC_MANIFEST = globalThis.__RSC_MANIFEST || {};
      globalThis.__RSC_MANIFEST["/home/page"] = {
        entryJSFiles: { layout: ["static/a.js", "static/b.js"], page: ["static/b.js", "static/c.js"] },
      };`;
    expect(readPageScripts(manifest)).toEqual(['static/a.js', 'static/b.js', 'static/c.js']);
  });
});

describe('readLazyParts', () => {
  it('lists the scripts of each part, without its styles', () => {
    const script = `x=>{x.v(l=>Promise.all(["static/chunks/a.js","static/chunks/a.css"].map(f=>x.l(f))))},
      y=>{y.v(l=>Promise.all(["static/chunks/b.js","static/chunks/c.js"].map(f=>y.l(f))))},["other"]`;
    expect(readLazyParts(script)).toEqual([
      ['static/chunks/a.js'],
      ['static/chunks/b.js', 'static/chunks/c.js'],
    ]);
  });
});

describe('withParts', () => {
  type TScript = { size: number; sources?: string[]; loads?: string[][] };

  const buildOf = (scripts: Record<string, TScript>) => {
    const of = (file: string) => scripts[file.replace('static/chunks/', '')];
    return {
      text: (file: string) => (of(file).loads ?? []).map((part) => JSON.stringify(part)).join(),
      size: (file: string) => of(file).size,
      holds: (file: string, source: string) => (of(file).sources ?? []).includes(source),
    };
  };
  const files = (...names: string[]) => names.map((name) => `static/chunks/${name}`);

  it('adds the scripts of a part once, and leaves out what waits for a click', () => {
    const build = buildOf({
      'page.js': { size: 5, loads: [files('table.js', 'shared.js'), files('dialog.js')] },
      'shared.js': { size: 2 },
      'table.js': { size: 3, sources: ['src/table.tsx'] },
      'dialog.js': { size: 9, sources: ['src/dialog.tsx'] },
    });
    expect(withParts(files('page.js', 'shared.js'), ['src/table.tsx'], build)).toEqual(
      files('page.js', 'shared.js', 'table.js')
    );
  });

  it('takes the part of the file alone, not a larger one that holds it too', () => {
    const build = buildOf({
      'page.js': { size: 5, loads: [files('report.js', 'table.js'), files('table.js')] },
      'report.js': { size: 1 },
      'table.js': { size: 3, sources: ['src/table.tsx'] },
    });
    expect(withParts(files('page.js'), ['src/table.tsx'], build)).toEqual(
      files('page.js', 'table.js')
    );
  });

  it('finds a part that another part loads', () => {
    const build = buildOf({
      'page.js': { size: 5, loads: [files('card.js')] },
      'card.js': { size: 1, sources: ['src/card.tsx'], loads: [files('viewer.js')] },
      'viewer.js': { size: 8, sources: ['src/viewer.tsx'] },
    });
    expect(withParts(files('page.js'), ['src/card.tsx', 'src/viewer.tsx'], build)).toEqual(
      files('page.js', 'card.js', 'viewer.js')
    );
  });

  it('adds nothing for a part that is in the page already', () => {
    const build = buildOf({ 'page.js': { size: 5, sources: ['src/table.tsx'] } });
    expect(withParts(files('page.js'), ['src/table.tsx'], build)).toEqual(files('page.js'));
  });

  it('fails where the page does not load the part, so a moved file does not go uncounted', () => {
    const build = buildOf({ 'page.js': { size: 5 } });
    expect(() => withParts(files('page.js'), ['src/table.tsx'], build)).toThrow('src/table.tsx');
  });
});
