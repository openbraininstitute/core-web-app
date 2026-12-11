import type { TTutorial } from '@/features/learn/tutorials/types';
import 'server-only';

import { z } from 'zod';

import { parseEach, rawTexts, readFrontMatter } from '@/features/learn/markdown';
import {
  DEFAULT_GET_STARTED_VIDEO_SLUG,
  TUTORIAL_CATEGORIES,
} from '@/features/learn/tutorials/constants';

const FrontMatter = z.strictObject({
  title: z.string().min(1),
  order: z.int().positive(),
  category: z.enum(TUTORIAL_CATEGORIES).optional(),
  video: z.url(),
  poster: z.string().regex(/^\/images\/learn\/tutorials\/[\w-]+\.webp$/),
});

function parseTutorial(slug: string, text: string): TTutorial & { order: number } {
  const { front, body } = readFrontMatter(text);
  if (body) throw new Error('text under the front matter is not shown anywhere');
  const { title, order, category, video, poster } = FrontMatter.parse(front);
  return { slug, title, order, category: category ?? null, posterImage: poster, url: video };
}

/**
 * Every tutorial, in its `order`, from `files` (path → Markdown). Every problem is collected, so
 * one run names them all: a file that does not parse, a missing field, an unknown category, an
 * `order` two files share.
 */
export function parseTutorials(files: Record<string, string>): TTutorial[] {
  const { items: tutorials, errors } = parseEach(files, parseTutorial);
  for (const [order, same] of Map.groupBy(tutorials, (t) => t.order)) {
    if (same.length > 1)
      errors.push(`order ${order} is in ${same.map((t) => `${t.slug}.md`).join(', ')}`);
  }
  if (!tutorials.some((t) => t.slug === DEFAULT_GET_STARTED_VIDEO_SLUG)) {
    errors.push(`${DEFAULT_GET_STARTED_VIDEO_SLUG}.md is missing`);
  }
  if (errors.length) throw new Error(`Tutorials content is invalid:\n${errors.join('\n')}`);
  return tutorials.sort((a, b) => a.order - b.order).map(({ order: _, ...tutorial }) => tutorial);
}

/**
 * The tutorials, bundled from tutorials/videos/*.md and parsed once when this module loads, as the
 * glossary is: a bad file fails the build, and no request is made for them at run time.
 */
export const TUTORIALS = parseTutorials(
  // whole modules: Next 16.4.5's production build renames the export `import: 'default'` reads
  rawTexts(import.meta.glob<{ default: string }>('./videos/*.md', { query: '?raw', eager: true }))
);
