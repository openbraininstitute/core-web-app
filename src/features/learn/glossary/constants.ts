/** The Learn glossary's fields and URL state. The terms are Markdown files in `terms/`, parsed by `content.ts`. */

import { createLoader, parseAsInteger, parseAsString, parseAsStringLiteral } from 'nuqs/server';

import {
  ElectrophysiologyIcon,
  ModellingIcon,
  NeuroscienceIcon,
  PlatformIcon,
  SimulateIcon,
} from '@/features/learn/components/icons';

export const GLOSSARY_CATEGORIES = [
  'Neuroscience',
  'Electrophysiology',
  'Modelling',
  'Simulation',
  'Platform',
] as const;

export type TGlossaryCategory = (typeof GLOSSARY_CATEGORIES)[number];

/** The term the glossary opens on when the URL names none, or one that does not exist. */
export const DEFAULT_GLOSSARY_TERM = 'neuron';

/**
 * The glossary's state, held in the URL and read on both sides with the same parsers: `q` what is
 * searched, `field` the category shown, `term` the term opened, `callout` how its one line is set.
 */
export const GLOSSARY_PARAMS = {
  q: parseAsString.withDefault(''),
  field: parseAsStringLiteral(GLOSSARY_CATEGORIES),
  term: parseAsString.withDefault(DEFAULT_GLOSSARY_TERM),
  callout: parseAsInteger,
};

export const loadGlossaryParams = createLoader(GLOSSARY_PARAMS);

/** A search as the server reads it: trimmed, lower case, and no longer than a term's name could be. */
export const normaliseGlossaryQuery = (query: string) => query.trim().toLowerCase().slice(0, 64);

/** Each category's colour, for its tag and dot: [text, fill]. */
export const CATEGORY_COLOURS: Record<TGlossaryCategory, [string, string]> = {
  Neuroscience: ['#003a8c', '#e6f4ff'],
  Electrophysiology: ['#ad4e00', '#fff4e6'],
  Modelling: ['#531dab', '#f4efff'],
  Simulation: ['#006d75', '#e6fffb'],
  Platform: ['#595959', '#f2f2f2'],
};

/** How long typing rests before the search goes to the server: one request per pause, not per key. */
export const SEARCH_DEBOUNCE_MS = 200;

/** Each field's icon on its filter chip. */
export const FIELD_ICON: Record<TGlossaryCategory, typeof NeuroscienceIcon> = {
  Neuroscience: NeuroscienceIcon,
  Electrophysiology: ElectrophysiologyIcon,
  Modelling: ModellingIcon,
  Simulation: SimulateIcon,
  Platform: PlatformIcon,
};
