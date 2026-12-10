import 'server-only';

import { parse } from 'yaml';
import { z } from 'zod';

const FRONT_MATTER = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/;
const LINK = /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/;

/** Text cut into its plain parts and its Markdown links `[text](https://…)`. */
export function linkParts(text: string): { text: string; href?: string }[] {
  const pieces = text.split(LINK);
  const parts: { text: string; href?: string }[] = [];
  for (let i = 0; i < pieces.length; i += 3) {
    if (pieces[i]) parts.push({ text: pieces[i] });
    if (i + 1 < pieces.length) parts.push({ text: pieces[i + 1], href: pieces[i + 2] });
  }
  return parts;
}

/** Text with each Markdown link replaced by its text. */
export const linkText = (text: string) =>
  linkParts(text)
    .map((part) => part.text)
    .join('');

/** The id a content file goes by: its name without `.md`. */
export const fileId = (file: string) => file.slice(file.lastIndexOf('/') + 1).replace(/\.md$/, '');

/** A Markdown file's front matter (YAML between `---` lines) and the text under it, trimmed. */
export function readFrontMatter(text: string): { front: unknown; body: string } {
  const [, front, body] = text.replaceAll('\r\n', '\n').match(FRONT_MATTER) ?? [];
  if (front === undefined) throw new Error('no front matter between --- lines');
  return { front: parse(front), body: body.trim() };
}

/**
 * `parseOne` over every file (path → Markdown), with every failure collected rather than the first
 * thrown, so one run names every bad file.
 */
export function parseEach<T>(
  files: Record<string, string>,
  parseOne: (id: string, text: string) => T
): { items: T[]; errors: string[] } {
  const items: T[] = [];
  const errors: string[] = [];
  for (const [file, text] of Object.entries(files)) {
    const id = fileId(file);
    try {
      items.push(parseOne(id, text));
    } catch (error) {
      const reason = error instanceof z.ZodError ? z.prettifyError(error) : String(error);
      errors.push(`${id}.md: ${reason}`);
    }
  }
  return { items, errors };
}

/** Each module's text, from an eager `import.meta.glob(..., { query: '?raw' })`. */
export const rawTexts = (modules: Record<string, { default: string }>) =>
  Object.fromEntries(Object.entries(modules).map(([file, module]) => [file, module.default]));
