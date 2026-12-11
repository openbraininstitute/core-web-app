import type { FuseResult } from 'fuse.js';
import type { TGlossaryCategory } from '@/features/learn/glossary/constants';

/** One term: a Markdown file in `terms/`, or an m-type or e-type from entitycore. */
export type TGlossaryTerm = {
  /** The file's name, and ?term=<id> in the URL. */
  id: string;
  term: string;
  category: TGlossaryCategory;
  /** The old Help glossary's "Type" (Experimental, Model); none for a cell type. */
  type?: string;
  /** The old Help glossary's "Status"; none for a cell type. */
  status?: string;
  /** The text, a string per paragraph. */
  body: string[];
};

export type TGlossaryHit = FuseResult<TGlossaryTerm>;
