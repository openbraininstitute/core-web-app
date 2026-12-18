/**
 * Builds a walkthrough's PDF in the browser, with no PDF library: the file is PDF 1.4 written by hand.
 *
 * Pages are A4 landscape (842 × 595 pt) with a 40 pt margin. Each step gets one page per screenshot
 * it uses. A page has the walkthrough's title and the page number at the top, then "Step n. Title",
 * the actions' words (numbered badges, Markdown, clickable links), and the screenshot at the bottom
 * with every action's box and badge drawn on it. Words that do not fit go on "(continued)" pages.
 *
 * Text uses the PDF's standard fonts (Helvetica, its bold and oblique styles, and Courier), not
 * embedded, in WinAnsi encoding; characters outside it print as `?`.
 *
 * PDF has no filter for AVIF, so each screenshot is fetched, decoded by the browser, drawn on an
 * `OffscreenCanvas` at most 2184 px wide, and stored as RGB pixels compressed with
 * `CompressionStream('deflate')` (a FlateDecode image).
 *
 * `makeWalkthroughPdf` needs a browser (`fetch`, `createImageBitmap`, `OffscreenCanvas`,
 * `CompressionStream`). The other exports are pure and run anywhere.
 */
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import { match } from 'ts-pattern';
import { unified } from 'unified';

import { PdfFont, WalkthroughAction } from '@/features/learn/walkthroughs/constants';
import { stepTitle, walkthroughFrames } from '@/features/learn/walkthroughs/helpers';

import type {
  TMarkdownNode,
  TMeasure,
  TPdfDrawn,
  TPdfFont,
  TPdfImage,
  TPdfLink,
  TPdfPage,
  TTextBlock,
  TTextLine,
  TTextRun,
  TWalkthrough,
  TWalkthroughFrame,
} from '@/features/learn/walkthroughs/types';

const PAGE = { w: 842, h: 595 };
const MARGIN = 40;
const WIDTH = PAGE.w - 2 * MARGIN;
const IMAGE_H = { most: 430, least: 260 };
const BODY_TOP = PAGE.h - 92;
const IMAGE_MAX_PX = 2184;

const GREEN = '0.22 0.62 0.05';
const NAVY = '0 0.153 0.4';
const GREY = '0.45 0.45 0.45';
const INK = '0.15 0.15 0.15';
const BLUE = '0.035 0.427 0.851';
const SKY = '0.251 0.663 1';
const CIRCLE_BEZIER_HANDLE = 0.5523;

const FONT_NAMES: Record<TPdfFont, string> = {
  F1: 'Helvetica',
  F2: 'Helvetica-Bold',
  F3: 'Helvetica-Oblique',
  F4: 'Helvetica-BoldOblique',
  F5: 'Courier',
};

const WIN_ANSI: Record<string, number> = {
  ...{ '€': 0x80, '‚': 0x82, ƒ: 0x83, '„': 0x84, '…': 0x85, '†': 0x86, '‡': 0x87, ˆ: 0x88 },
  ...{ '‰': 0x89, Š: 0x8a, '‹': 0x8b, Œ: 0x8c, Ž: 0x8e, '‘': 0x91, '’': 0x92, '“': 0x93 },
  ...{ '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '˜': 0x98, '™': 0x99, š: 0x9a, '›': 0x9b },
  ...{ œ: 0x9c, ž: 0x9e, Ÿ: 0x9f, μ: 0xb5, '−': 0x2d, '→': 0x3e, ' ': 0x20 },
};

/**
 * Makes text safe for a PDF string in parentheses: maps each character to its WinAnsi byte and
 * escapes `\`, `(` and `)`. Typographic quotes, dashes and `…` get their WinAnsi bytes; `−` becomes
 * `-` and `→` becomes `>`; any other character outside WinAnsi becomes `?`.
 *
 * @param value - Any text.
 * @returns A string of one-byte characters (0–255), ready to write as Latin-1.
 * @example
 * pdfText('5 μm (max)'); // '5 \xb5m \\(max\\)'
 */
export function pdfText(value: string): string {
  return [...value]
    .map((ch) => {
      const code = ch.charCodeAt(0);
      const byte = (code < 0x80 || (code >= 0xa0 && code <= 0xff) ? code : WIN_ANSI[ch]) ?? 0x3f;
      return String.fromCharCode(byte);
    })
    .join('')
    .replace(/[\\()]/g, (ch) => `\\${ch}`);
}

/**
 * Makes a link's address safe for a PDF link: it percent-encodes spaces, control characters and
 * non-ASCII characters, and keeps what is already encoded, so `%20` stays `%20`.
 *
 * @param url - The address as written in the Markdown link.
 * @returns The address in printable ASCII. A broken character (a lone surrogate) becomes `%EF%BF%BD`.
 * @example
 * pdfUri('https://example.org/a%20b c?q=μm'); // 'https://example.org/a%20b%20c?q=%CE%BCm'
 */
export function pdfUri(url: string): string {
  return url.toWellFormed().replace(/[^\x21-\x7e]/gu, encodeURIComponent);
}

/** A number for the PDF's content stream, with two decimals. */
const n = (value: number) => value.toFixed(2);

/** The path operators of a rectangle with rounded corners, PDF points from the bottom left. */
function roundedRect(x: number, y: number, w: number, h: number, r: number): string {
  const k = r * CIRCLE_BEZIER_HANDLE;
  return [
    `${n(x + r)} ${n(y)} m`,
    `${n(x + w - r)} ${n(y)} l`,
    `${n(x + w - r + k)} ${n(y)} ${n(x + w)} ${n(y + r - k)} ${n(x + w)} ${n(y + r)} c`,
    `${n(x + w)} ${n(y + h - r)} l`,
    `${n(x + w)} ${n(y + h - r + k)} ${n(x + w - r + k)} ${n(y + h)} ${n(x + w - r)} ${n(y + h)} c`,
    `${n(x + r)} ${n(y + h)} l`,
    `${n(x + r - k)} ${n(y + h)} ${n(x)} ${n(y + h - r + k)} ${n(x)} ${n(y + h - r)} c`,
    `${n(x)} ${n(y + r)} l`,
    `${n(x)} ${n(y + r - k)} ${n(x + r - k)} ${n(y)} ${n(x + r)} ${n(y)} c h`,
  ].join(' ');
}

/** The content-stream operators that draw one string at a point. */
const text = (value: string, x: number, y: number, size: number, font: TPdfFont, colour: string) =>
  `BT /${font} ${size} Tf ${colour} rg ${n(x)} ${n(y)} Td (${pdfText(value)}) Tj ET`;

const fontOf = (bold: boolean, italic: boolean): TPdfFont =>
  match([bold, italic])
    .with([true, true], () => PdfFont.BoldItalic)
    .with([true, false], () => PdfFont.Bold)
    .with([false, true], () => PdfFont.Italic)
    .otherwise(() => PdfFont.Regular);

/** Turns Markdown inline nodes into text runs, each with its font and link. */
function inline(
  nodes: TMarkdownNode[] = [],
  style = { bold: false, italic: false, link: '' }
): TTextRun[] {
  return nodes.flatMap((node): TTextRun[] => {
    const font = fontOf(style.bold, style.italic);
    const link = style.link || undefined;
    return match(node.type)
      .with('text', 'html', () => [{ text: node.value ?? '', font, link }])
      .with('inlineCode', () => [{ text: node.value ?? '', font: PdfFont.Mono, link }])
      .with('strong', () => inline(node.children, { ...style, bold: true }))
      .with('emphasis', () => inline(node.children, { ...style, italic: true }))
      .with('delete', () => inline(node.children, style))
      .with('link', () => inline(node.children, { ...style, link: node.url ?? '' }))
      .with('image', () => [{ text: node.alt ?? '', font, link }])
      .with('break', () => [{ text: '\n', font }])
      .otherwise(() => inline(node.children, style));
  });
}

/**
 * Parses Markdown (with GitHub tables and strike) into the text blocks the PDF lays out.
 * Paragraphs and code blocks become one block each; headings become bold navy blocks, larger for
 * levels 1–3; each list item is indented 14 pt with a `•` or number bullet; quotes are indented
 * 10 pt in grey; each table row becomes one line with cells split by `|`; rules are dropped.
 *
 * @param markdown - Markdown text, such as an action's `description`.
 * @param size - The body font size, PDF points. Defaults to 11.
 * @returns The blocks in reading order, not yet wrapped (see `wrapBlocks`).
 */
export function markdownBlocks(markdown: string, size = 11): TTextBlock[] {
  const tree = unified().use(remarkParse).use(remarkGfm).parse(markdown);
  const blocks: TTextBlock[] = [];
  const walk = (nodes: TMarkdownNode[] = [], indent: number, colour: string, bullet?: string) => {
    nodes.forEach((node, i) => {
      const first = { bullet: i === 0 ? bullet : undefined };
      match(node.type)
        .with('paragraph', () =>
          blocks.push({ runs: inline(node.children), size, indent, colour, gap: 4, ...first })
        )
        .with('heading', () =>
          blocks.push({
            runs: inline(node.children, { bold: true, italic: false, link: '' }),
            size: size + Math.max(0, 4 - (node.depth ?? 4)),
            indent,
            colour: NAVY,
            gap: 6,
            ...first,
          })
        )
        .with('list', () => {
          for (const [j, item] of (node.children ?? []).entries())
            walk(
              item.children,
              indent + 14,
              colour,
              node.ordered ? `${(node.start ?? 1) + j}.` : '•'
            );
        })
        .with('blockquote', () => walk(node.children, indent + 10, GREY, first.bullet))
        .with('code', () =>
          blocks.push({
            runs: [{ text: node.value ?? '', font: PdfFont.Mono }],
            size: size - 1,
            indent: indent + 6,
            colour: INK,
            gap: 4,
            ...first,
          })
        )
        .with('table', () => {
          for (const row of node.children ?? [])
            blocks.push({
              runs: (row.children ?? []).flatMap((cell, c) => [
                ...(c ? [{ text: '   |   ', font: PdfFont.Regular }] : []),
                ...inline(cell.children),
              ]),
              size,
              indent,
              colour,
              gap: 2,
            });
        })
        .with('thematicBreak', () => undefined)
        .otherwise(() => walk(node.children, indent, colour, first.bullet));
    });
  };
  walk(tree.children, 0, INK);
  return blocks;
}

/**
 * Wraps text blocks into lines that fit a width. Breaks between words, and at every `\n` in a run;
 * a word wider than the whole width stays on its own line. Each piece keeps its font, link and
 * x position, so links can be made clickable.
 *
 * @param blocks - Blocks from `markdownBlocks`.
 * @param width - The width to fit, PDF points.
 * @param measure - Gives a text's width, PDF points, in a font and size.
 * @returns The lines in order; only a block's first line keeps its `gap` and `bullet`.
 */
export function wrapBlocks(blocks: TTextBlock[], width: number, measure: TMeasure): TTextLine[] {
  const lines: TTextLine[] = [];
  for (const block of blocks) {
    const left = block.indent + (block.bullet ? 12 : 0);
    let line: TTextLine = { pieces: [], size: block.size, colour: block.colour, gap: block.gap };
    if (block.bullet) line.bullet = { text: block.bullet, x: block.indent };
    let x = left;
    const breakLine = () => {
      lines.push(line);
      line = { pieces: [], size: block.size, colour: block.colour, gap: 0 };
      x = left;
    };
    for (const run of block.runs) {
      for (const [i, part] of run.text.split('\n').entries()) {
        if (i > 0) breakLine();
        for (const word of part.match(/\S+\s*|\s+/g) ?? []) {
          const w = measure(word, run.font, block.size);
          const bare = measure(word.trimEnd(), run.font, block.size);
          if (x + bare > width && line.pieces.length) breakLine();
          if (x === left && !word.trim()) continue;
          line.pieces.push({ ...run, text: word, x, w: bare });
          x += w;
        }
      }
    }
    lines.push(line);
  }
  return lines;
}

const lineHeight = (line: TTextLine) => line.size * 1.35 + line.gap;

/** How many lines, from the first, fit in `room` PDF points of height. */
function fitting(lines: TTextLine[], room: number): number {
  let used = 0;
  let count = 0;
  for (const line of lines) {
    used += lineHeight(line);
    if (used > room) break;
    count += 1;
  }
  return count;
}

/**
 * Makes the text measure for the PDF. It measures with the browser's Helvetica (or Arial) on an
 * `OffscreenCanvas`, plus 3%. Courier is measured as 0.6 em per character. With no
 * `OffscreenCanvas` or no 2D context, it estimates 0.55 em per character.
 *
 * @returns A `TMeasure`: text width, in the same unit as the font size (PDF points).
 */
export function canvasMeasure(): TMeasure {
  const canvas = typeof OffscreenCanvas === 'undefined' ? null : new OffscreenCanvas(1, 1);
  const ctx = canvas?.getContext('2d');
  return (value, font, size) => {
    if (font === PdfFont.Mono) return value.length * size * 0.6;
    if (!ctx) return value.length * size * 0.55;
    const weight = font === PdfFont.Bold || font === PdfFont.BoldItalic ? 'bold ' : '';
    const slant = font === PdfFont.Italic || font === PdfFont.BoldItalic ? 'italic ' : '';
    ctx.font = `${slant}${weight}${size}px Helvetica, Arial, sans-serif`;
    return ctx.measureText(value).width * 1.03;
  };
}

/**
 * Splits a walkthrough into PDF pages: one per step and per screenshot that step uses, with the
 * frames shown on it. Words that overflow a page are split later, when drawing.
 *
 * @param walkthrough - A generated walkthrough manifest.
 * @returns The pages in order, each with its step index, step title, screenshot index and frames.
 * @throws TypeError when `walkthrough.marks` has no entry for a step of the spec.
 */
export function walkthroughPages(walkthrough: TWalkthrough): TPdfPage[] {
  const frames = walkthroughFrames(walkthrough);
  return walkthrough.spec.steps.flatMap((_, s) => {
    const own = frames.filter((f) => f.step === s);
    return [...new Set(own.map((f) => f.image))].map((image) => ({
      step: s,
      title: stepTitle(walkthrough.spec, s),
      image,
      frames: own.filter((f) => f.image === image),
    }));
  });
}

/** The wrapped words of a page's frames: each frame's title and description, its first line badged with its number. */
function pageLines(frames: TWalkthroughFrame[], measure: TMeasure): TTextLine[] {
  return frames.flatMap((frame) => {
    const head: TTextBlock = {
      runs: [{ text: frame.title ?? (frame.description ? '' : frame.label), font: PdfFont.Bold }],
      size: 12,
      indent: 24,
      colour: NAVY,
      gap: 8,
    };
    const body = frame.description
      ? markdownBlocks(frame.description).map((b) => ({ ...b, indent: b.indent + 24 }))
      : [];
    const lines = wrapBlocks(head.runs[0].text ? [head, ...body] : body, WIDTH, measure);
    if (lines[0]) {
      lines[0].badge = frame.index + 1;
      lines[0].gap = 8;
    }
    return lines;
  });
}

function drawLines(lines: TTextLine[], top: number): { content: string[]; links: TPdfLink[] } {
  const content: string[] = [];
  const links: TPdfLink[] = [];
  let y = top;
  for (const line of lines) {
    y -= lineHeight(line);
    if (line.badge !== undefined) {
      const r = 8;
      content.push(`q ${GREEN} rg ${roundedRect(MARGIN, y - 3, 2 * r, 2 * r, r)} f Q`);
      const label = String(line.badge);
      content.push(
        text(label, MARGIN + r - label.length * 2.8, y + 1.5, 10, PdfFont.Bold, '1 1 1')
      );
    }
    if (line.bullet)
      content.push(
        text(line.bullet.text, MARGIN + line.bullet.x, y, line.size, PdfFont.Regular, line.colour)
      );
    for (const piece of line.pieces) {
      const colour = piece.link ? BLUE : line.colour;
      content.push(text(piece.text, MARGIN + piece.x, y, line.size, piece.font, colour));
      if (piece.link && /^(https?:|mailto:)/.test(piece.link))
        links.push({
          url: piece.link,
          rect: [MARGIN + piece.x, y - 2, MARGIN + piece.x + piece.w, y + line.size],
        });
    }
  }
  return { content, links };
}

/** Each frame's box and numbered badge on the page's screenshot; a highlight also dims the rest of it. */
function drawMarks(
  walkthrough: TWalkthrough,
  frames: TWalkthroughFrame[],
  image: { x: number; y: number; w: number; h: number }
) {
  const { shot } = walkthrough;
  const scale = image.w / shot.w;
  const top = image.y + image.h;
  return frames.flatMap(({ box, radius, index, action }) => {
    const w = box.w * scale;
    const h = box.h * scale;
    const x = image.x + box.x * scale;
    const y = top - box.y * scale - h;
    const r = Math.min(w / 2, h / 2, radius * scale);
    const badge = 8;
    const bx = Math.max(x, image.x + badge);
    const by = Math.min(y + h, top - badge);
    const shape =
      action === WalkthroughAction.Highlight
        ? [
            `q /Dim gs 0 0.06 0.15 rg ${roundedRect(image.x, image.y, image.w, image.h, 0)} ${roundedRect(x, y, w, h, r)} f* Q`,
            `q ${SKY} RG 1.5 w ${roundedRect(x, y, w, h, r)} S Q`,
          ]
        : [`q ${GREEN} RG 2 w ${roundedRect(x, y, w, h, r)} S Q`];
    return [
      ...shape,
      `q ${GREEN} rg ${roundedRect(bx - badge, by - badge, 2 * badge, 2 * badge, badge)} f Q`,
      text(
        String(index + 1),
        bx - 2.8 * String(index + 1).length,
        by - 3.5,
        10,
        PdfFont.Bold,
        '1 1 1'
      ),
    ];
  });
}

/** One page's content streams: the page with the screenshot, then "(continued)" pages for the words that did not fit. */
function drawPage(walkthrough: TWalkthrough, page: TPdfPage, measure: TMeasure): TPdfDrawn[] {
  const { shot } = walkthrough;
  const head = (continued: boolean) => [
    text(
      `Step ${page.step + 1}. ${page.title}${continued ? ' (continued)' : ''}`,
      MARGIN,
      PAGE.h - 68,
      20,
      PdfFont.Bold,
      NAVY
    ),
  ];
  const lines = pageLines(page.frames, measure);
  const room = BODY_TOP - MARGIN;
  const wordsH = lines.reduce((sum, line) => sum + lineHeight(line), 0);
  const imageH = Math.max(IMAGE_H.least, Math.min(IMAGE_H.most, room - wordsH - 14));
  const scale = Math.min(WIDTH / shot.w, imageH / shot.h);
  const image = {
    w: shot.w * scale,
    h: shot.h * scale,
    x: (PAGE.w - shot.w * scale) / 2,
    y: MARGIN,
  };
  const here = lines.slice(0, fitting(lines, room - image.h - 13.5));
  const first = drawLines(here, BODY_TOP);
  const drawn: TPdfDrawn[] = [
    {
      content: [
        ...head(false),
        ...first.content,
        `q ${n(image.w)} 0 0 ${n(image.h)} ${n(image.x)} ${n(image.y)} cm /Im Do Q`,
        `q 0.85 0.85 0.85 RG 0.75 w ${roundedRect(image.x, image.y, image.w, image.h, 0)} S Q`,
        ...drawMarks(walkthrough, page.frames, image),
      ].join('\n'),
      image: page.image,
      links: first.links,
    },
  ];
  let rest = lines.slice(here.length);
  while (rest.length) {
    const fit = rest.slice(0, Math.max(1, fitting(rest, room)));
    const more = drawLines(fit, BODY_TOP);
    drawn.push({
      content: [...head(true), ...more.content].join('\n'),
      image: null,
      links: more.links,
    });
    rest = rest.slice(fit.length);
  }
  return drawn;
}

/** The string's bytes, one per character (the low 8 bits). */
const latin1 = (value: string) => Uint8Array.from(value, (ch) => ch.charCodeAt(0) & 0xff);

/**
 * Writes the whole PDF file from a walkthrough and its screenshots, already decoded. Pure: it does
 * no fetch and needs no canvas, so tests can call it with a stub measure.
 *
 * @param walkthrough - A generated walkthrough manifest.
 * @param images - The decoded screenshots, by index in `walkthrough.images`. It must hold every
 *   screenshot a page uses.
 * @param measure - Gives a text's width, PDF points (see `canvasMeasure`).
 * @returns The PDF file's bytes.
 * @throws Error `No screenshot <i>` when a page uses a screenshot that `images` does not hold.
 * @throws TypeError when `walkthrough.marks` has no entry for a step of the spec.
 */
export function walkthroughPdf(
  walkthrough: TWalkthrough,
  images: ReadonlyMap<number, TPdfImage>,
  measure: TMeasure
): Uint8Array<ArrayBuffer> {
  const drawn = walkthroughPages(walkthrough).flatMap((page) =>
    drawPage(walkthrough, page, measure)
  );
  const bodies: (string | Uint8Array)[][] = [[]];
  const add = (...body: (string | Uint8Array)[]) => bodies.push(body) - 1;
  const reserve = () => add();

  const catalog = reserve();
  const tree = reserve();
  const fonts = Object.entries(FONT_NAMES).map(
    ([key, name]) =>
      [
        key,
        add(`<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`),
      ] as const
  );
  const dim = add('<< /Type /ExtGState /ca 0.45 >>');
  const imageIds = new Map<number, number>();
  for (const i of new Set(drawn.map((d) => d.image).filter((i) => typeof i === 'number'))) {
    const image = images.get(i);
    if (!image) throw new Error(`No screenshot ${i}`);
    imageIds.set(
      i,
      add(
        `<< /Type /XObject /Subtype /Image /Width ${image.w} /Height ${image.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length ${image.flate.length} >>\nstream\n`,
        image.flate,
        '\nendstream'
      )
    );
  }
  const fontRes = fonts.map(([key, id]) => `/${key} ${id} 0 R`).join(' ');
  const pageIds = drawn.map((page, i) => {
    const content = latin1(
      [
        text(walkthrough.spec.title, MARGIN, PAGE.h - 42, 11, PdfFont.Regular, GREY),
        text(
          `${i + 1} / ${drawn.length}`,
          PAGE.w - MARGIN - 34,
          PAGE.h - 42,
          11,
          PdfFont.Regular,
          GREY
        ),
        page.content,
      ].join('\n')
    );
    const contentId = add(`<< /Length ${content.length} >>\nstream\n`, content, '\nendstream');
    const annots = page.links.map(({ url, rect }) =>
      add(
        `<< /Type /Annot /Subtype /Link /Rect [${rect.map(n).join(' ')}] /Border [0 0 0] /A << /Type /Action /S /URI /URI (${pdfText(pdfUri(url))}) >> >>`
      )
    );
    const xobject = page.image === null ? '' : `/XObject << /Im ${imageIds.get(page.image)} 0 R >>`;
    return add(
      `<< /Type /Page /Parent ${tree} 0 R /MediaBox [0 0 ${PAGE.w} ${PAGE.h}] /Contents ${contentId} 0 R /Resources << /Font << ${fontRes} >> /ExtGState << /Dim ${dim} 0 R >> ${xobject} >>${annots.length ? ` /Annots [${annots.map((a) => `${a} 0 R`).join(' ')}]` : ''} >>`
    );
  });
  bodies[catalog] = ['<< /Type /Catalog /Pages ', `${tree} 0 R >>`];
  bodies[tree] = [
    `<< /Type /Pages /Count ${pageIds.length} /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] >>`,
  ];

  const parts: Uint8Array[] = [latin1('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n')];
  let length = parts[0].length;
  const offsets: number[] = [];
  const push = (bytes: Uint8Array) => {
    parts.push(bytes);
    length += bytes.length;
  };
  for (let id = 1; id < bodies.length; id++) {
    offsets[id] = length;
    push(latin1(`${id} 0 obj\n`));
    for (const part of bodies[id]) push(typeof part === 'string' ? latin1(part) : part);
    push(latin1('\nendobj\n'));
  }
  const xref = length;
  const rows = offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`);
  push(latin1(`xref\n0 ${bodies.length}\n0000000000 65535 f \n${rows.join('')}`));
  push(
    latin1(
      `trailer\n<< /Size ${bodies.length} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF\n`
    )
  );

  const pdf = new Uint8Array(length);
  let at = 0;
  for (const part of parts) {
    pdf.set(part, at);
    at += part.length;
  }
  return pdf;
}

/** Fetches one screenshot and decodes it into Flate-compressed RGB pixels, at most `IMAGE_MAX_PX` wide. */
async function pdfImage(src: string): Promise<TPdfImage> {
  const response = await fetch(src);
  if (!response.ok) throw new Error(`Could not load ${src}`);
  const bitmap = await createImageBitmap(await response.blob());
  const scale = Math.min(1, IMAGE_MAX_PX / bitmap.width);
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const ctx = new OffscreenCanvas(w, h).getContext('2d');
  if (!ctx) throw new Error('No canvas to decode the screenshots');
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const rgba = ctx.getImageData(0, 0, w, h).data;
  const rgb = new Uint8Array(w * h * 3);
  for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) {
    rgb[j] = rgba[i];
    rgb[j + 1] = rgba[i + 1];
    rgb[j + 2] = rgba[i + 2];
  }
  const flate = new Response(
    new Blob([rgb]).stream().pipeThrough(new CompressionStream('deflate'))
  );
  return { w, h, flate: new Uint8Array(await flate.arrayBuffer()) };
}

/**
 * Makes a walkthrough's PDF in the browser. Fetches and decodes only the screenshots its pages use,
 * then writes the file with `walkthroughPdf` and `canvasMeasure`. Learn calls it through TanStack
 * Query when the user asks for the PDF.
 *
 * @param walkthrough - A generated walkthrough manifest.
 * @returns A promise of the PDF, as a `Blob` of type `application/pdf`.
 * @throws Error `Could not load <url>` when a screenshot's response is not OK.
 * @throws Error `No canvas to decode the screenshots` when an `OffscreenCanvas` has no 2D context.
 * @throws The rejection of `fetch` or `createImageBitmap` when a screenshot cannot be downloaded
 *   or decoded.
 */
export async function makeWalkthroughPdf(walkthrough: TWalkthrough): Promise<Blob> {
  const used = [...new Set(walkthroughPages(walkthrough).map((page) => page.image))];
  const images = new Map(
    await Promise.all(used.map(async (i) => [i, await pdfImage(walkthrough.images[i])] as const))
  );
  return new Blob([walkthroughPdf(walkthrough, images, canvasMeasure())], {
    type: 'application/pdf',
  });
}
