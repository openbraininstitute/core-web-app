import type { IAnnotation } from '@/api/entitycore/types/shared/global';
import type { EntityCoreResponse } from '@/api/entitycore/types/shared/response';
import type { TGlossaryTerm } from '@/features/learn/glossary/types';
import 'server-only';

import { getEtypes } from '@/api/entitycore/queries/annotations/etype';
import { getMtypes } from '@/api/entitycore/queries/annotations/mtype';
import { GLOSSARY_TERMS } from '@/features/learn/glossary/content';
import { logError } from '@/utils/logger';

const PAGE_SIZE = 100;
const KEEP_MS = 60 * 60 * 1000;

type TGetTypes = (args: {
  filters: { page: number; page_size: number };
}) => Promise<EntityCoreResponse<IAnnotation>>;

/** Every page: the first gives the total, then the rest at once. */
async function allPages(get: TGetTypes): Promise<IAnnotation[]> {
  const first = await get({ filters: { page: 1, page_size: PAGE_SIZE } });
  const pages = Math.ceil(first.pagination.total_items / PAGE_SIZE);
  const rest = await Promise.all(
    Array.from({ length: Math.max(pages - 1, 0) }, (_, i) =>
      get({ filters: { page: i + 2, page_size: PAGE_SIZE } })
    )
  );
  return [first, ...rest].flatMap((page) => page.data);
}

/**
 * One Cell entry, as the old Help glossary's M-type and E-type pages: every type, A to Z, its name
 * in bold and its definition, as one list.
 */
function cellEntry(id: string, term: string, items: IAnnotation[]): TGlossaryTerm {
  const line = (item: IAnnotation) =>
    // the old page showed this when a type had no definition; one line per type keeps the list whole
    `- **${item.pref_label}**: ${(item.definition || 'No description available.').replace(/\s+/g, ' ').trim()}`;
  const sorted = items.toSorted((a, b) => a.pref_label.localeCompare(b.pref_label));
  return { id, term, category: 'Cell', body: [sorted.map(line).join('\n')] };
}

async function loadGlossary(): Promise<TGlossaryTerm[]> {
  const [mtypes, etypes] = await Promise.all([allPages(getMtypes), allPages(getEtypes)]);
  return [
    ...GLOSSARY_TERMS,
    cellEntry('cell-m-type', 'M-type', mtypes),
    cellEntry('cell-e-type', 'E-type', etypes),
  ].sort((a, b) => a.term.localeCompare(b.term));
}

let kept: { until: number; terms: Promise<TGlossaryTerm[]> } | undefined;

/**
 * Every term: the bundled ones and the Cell entries built from entitycore's m-types and e-types. The types are the same
 * for every user and change rarely, so the list is kept in memory for an hour per server process
 * (two requests an hour, not two per search). If entitycore fails, the bundled terms are shown and
 * the next request tries again.
 */
export function getGlossaryTerms(): Promise<TGlossaryTerm[]> {
  if (!kept || kept.until < Date.now()) {
    const terms = loadGlossary().catch((error: unknown) => {
      logError('Glossary: could not load the m-types and e-types', error);
      kept = undefined;
      return GLOSSARY_TERMS;
    });
    kept = { until: Date.now() + KEEP_MS, terms };
  }
  return kept.terms;
}
