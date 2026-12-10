import type { FuseResult } from 'fuse.js';
import type { TGlossaryCategory } from '@/features/learn/glossary/constants';

/** One term, as its Markdown file gives it. */
export type TGlossaryTerm = {
  /** The file's name, and ?term=<id> in the URL. */
  id: string;
  term: string;
  /** Other names and abbreviations it goes by. */
  aka?: string[];
  category: TGlossaryCategory;
  /** The answer in one sentence. */
  short: string;
  /** The file's text, a string per paragraph. */
  body: string[];
  /** A few numbers worth knowing, typical values rather than laws. */
  facts?: { label: string; value: string }[];
  /** Where it turns up on the platform, each a path through the menus. */
  platform?: string[][];
  /** Ids of other terms. */
  related?: string[];
};

export type TGlossaryHit = FuseResult<TGlossaryTerm>;
