/** The Learn glossary's sections and URL state. The terms are Markdown files in `terms/`, parsed by `content.ts`. */

import { createLoader, parseAsString, parseAsStringLiteral } from 'nuqs/server';

import { DataIcon, ModellingIcon, NeuroscienceIcon } from '@/features/learn/components/icons';

/** The old Help glossary's sections: Data and Artifact (its Sanity entries), Cell (m-types, e-types). */
export const GLOSSARY_CATEGORIES = ['Data', 'Artifact', 'Cell'] as const;

export type TGlossaryCategory = (typeof GLOSSARY_CATEGORIES)[number];

/** The term the glossary opens on when the URL names none, or one that does not exist. */
export const DEFAULT_GLOSSARY_TERM = 'experimental-data';

/**
 * The glossary's state, held in the URL and read on both sides with the same parsers: `q` what is
 * searched, `field` the section shown, `term` the term opened.
 */
export const GLOSSARY_PARAMS = {
  q: parseAsString.withDefault(''),
  field: parseAsStringLiteral(GLOSSARY_CATEGORIES),
  term: parseAsString.withDefault(DEFAULT_GLOSSARY_TERM),
};

export const loadGlossaryParams = createLoader(GLOSSARY_PARAMS);

/** A search as the server reads it: trimmed, lower case, and no longer than a term's name could be. */
export const normaliseGlossaryQuery = (query: string) => query.trim().toLowerCase().slice(0, 64);

/** Each section's colour, for its tag and dot: [text, fill]. */
export const CATEGORY_COLOURS: Record<TGlossaryCategory, [string, string]> = {
  Data: ['#595959', '#f2f2f2'],
  Artifact: ['#531dab', '#f4efff'],
  Cell: ['#003a8c', '#e6f4ff'],
};

/** How long typing rests before the search goes to the server: one request per pause, not per key. */
export const SEARCH_DEBOUNCE_MS = 200;

/** Each section's icon on its filter chip. */
export const FIELD_ICON: Record<TGlossaryCategory, typeof NeuroscienceIcon> = {
  Data: DataIcon,
  Artifact: ModellingIcon,
  Cell: NeuroscienceIcon,
};
