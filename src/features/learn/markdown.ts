import 'server-only';

import { parse } from 'yaml';
import { z } from 'zod';

const FRONT_MATTER = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/;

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
