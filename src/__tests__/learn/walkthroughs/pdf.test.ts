import { describe, expect, it } from 'vitest';

import { WALKTHROUGH } from '@/__tests__/learn/walkthroughs/fixture';
import {
  markdownBlocks,
  pdfText,
  pdfUri,
  walkthroughPages,
  walkthroughPdf,
  wrapBlocks,
} from '@/features/learn/walkthroughs/pdf';

import type { TPdfImage, TWalkthrough } from '@/features/learn/walkthroughs/types';

const measure = (text: string) => text.length * 5;
const decode = (pdf: Uint8Array) => Array.from(pdf, (b) => String.fromCharCode(b)).join('');
const images = (w: TWalkthrough) =>
  new Map<number, TPdfImage>(
    w.images.map((_, i) => [i, { w: 2, h: 1, flate: new Uint8Array([1, 2, 3]) }])
  );

describe('walkthrough PDF', () => {
  it('encodes a link once: spaces and non-ASCII get escaped, an existing %20 stays', () => {
    expect(pdfUri('https://example.org/a%20b c?q=μm')).toBe(
      'https://example.org/a%20b%20c?q=%CE%BCm'
    );
    expect(pdfUri('https://a.org/\ud800')).toBe('https://a.org/%EF%BF%BD');
  });

  it('writes the quotes, dashes and µ an assistant writes, and ? only for what WinAnsi lacks', () => {
    expect(pdfText('It’s “ok” – 5 μm…')).toBe('It\x92s \x93ok\x94 \x96 5 \xb5m\x85');
    expect(pdfText('(a\\b) 🧠')).toBe('\\(a\\\\b\\) ?');
  });

  it('turns Markdown into styled blocks: bold, italic, code, links, lists', () => {
    const [para, first, second] = markdownBlocks(
      'Click **Mouse**, *then* `x` [docs](https://a.org).\n\n1. one\n2. two'
    );
    expect(para.runs.map((r) => [r.text, r.font, r.link])).toEqual([
      ['Click ', 'F1', undefined],
      ['Mouse', 'F2', undefined],
      [', ', 'F1', undefined],
      ['then', 'F3', undefined],
      [' ', 'F1', undefined],
      ['x', 'F5', undefined],
      [' ', 'F1', undefined],
      ['docs', 'F1', 'https://a.org'],
      ['.', 'F1', undefined],
    ]);
    expect([first.bullet, second.bullet]).toEqual(['1.', '2.']);
    expect(first.indent).toBe(14);
  });

  it('wraps words onto lines no wider than asked, keeping each word whole', () => {
    const lines = wrapBlocks(markdownBlocks('aaaa bbbb cccc dddd'), 50, measure);
    expect(lines.map((l) => l.pieces.map((p) => p.text.trim()).join(' '))).toEqual([
      'aaaa bbbb',
      'cccc dddd',
    ]);
  });

  it('makes a page per screenshot of each step, its actions numbered in their step', () => {
    const pages = walkthroughPages(WALKTHROUGH);
    expect(pages.map((p) => [p.title, p.frames.map((f) => f.index + 1)])).toEqual([
      ['Open Data', [1]],
      ['Search and filter', [1, 2]],
      ['Search and filter', [3]],
      ['Step 3', [1]],
    ]);
  });

  it('is a PDF with one page object per page, its screenshots as Flate, its links clickable', () => {
    const w = WALKTHROUGH;
    const text = decode(walkthroughPdf(w, images(w), measure));
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true);
    expect(text.match(/\/Type \/Page /g)).toHaveLength(walkthroughPages(w).length);
    expect(text).toContain('/Filter /FlateDecode');
    expect(text).toContain('/F4');
  });

  it('puts a link annotation on a Markdown link', () => {
    const w = WALKTHROUGH;
    const linked: TWalkthrough = {
      ...w,
      spec: {
        ...w.spec,
        steps: w.spec.steps.map((s, i) =>
          i === 0
            ? {
                ...s,
                actions: s.actions.map((a) => ({
                  ...a,
                  description: 'See [the docs](https://example.org).',
                })),
              }
            : s
        ),
      },
    };
    const text = decode(walkthroughPdf(linked, images(w), measure));
    expect(text).toContain('/URI (https://example.org)');
  });
});
