import type { TGlossaryTerm } from '@/features/learn/glossary/types';
import 'server-only';

import { z } from 'zod';

import { DEFAULT_GLOSSARY_TERM, GLOSSARY_CATEGORIES } from '@/features/learn/glossary/constants';
import { parseEach, rawTexts, readFrontMatter } from '@/features/learn/markdown';

const FrontMatter = z.strictObject({
  term: z.string().min(1),
  category: z.enum(GLOSSARY_CATEGORIES),
  type: z.string().min(1),
  status: z.string().min(1),
});

function parseTerm(id: string, text: string): TGlossaryTerm {
  const { front, body } = readFrontMatter(text);
  const paragraphs = body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (paragraphs.length === 0) throw new Error('no text under the front matter');
  return { id, ...FrontMatter.parse(front), body: paragraphs };
}

/**
 * Every term, A to Z, from `files` (path → Markdown). Every problem is collected, so one run names
 * them all: a file that does not parse, a missing field, an unknown category.
 */
export function parseGlossary(files: Record<string, string>): TGlossaryTerm[] {
  const { items: terms, errors } = parseEach(files, parseTerm);
  if (!terms.some((t) => t.id === DEFAULT_GLOSSARY_TERM)) {
    errors.push(`${DEFAULT_GLOSSARY_TERM}.md is missing`);
  }
  if (errors.length) throw new Error(`Glossary content is invalid:\n${errors.join('\n')}`);
  return terms.sort((a, b) => a.term.localeCompare(b.term));
}

/**
 * The glossary, bundled from glossary/terms/*.md (a Turbopack `?raw` rule in next.config.ts) and
 * parsed once when this module loads: a bad file fails the build, an edited one hot-reloads in dev.
 */
export const GLOSSARY_TERMS = parseGlossary(
  // whole modules: Next 16.4.5's production build renames the export `import: 'default'` reads
  rawTexts(import.meta.glob<{ default: string }>('./terms/*.md', { query: '?raw', eager: true }))
);
