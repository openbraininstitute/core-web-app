import type { TGlossaryHit, TGlossaryTerm } from '@/features/learn/glossary/types';
import 'server-only';

import Fuse, { type FuseResultMatch, type RangeTuple } from 'fuse.js';

import { GLOSSARY_TERMS } from '@/features/learn/glossary/content';
import { linkText } from '@/features/learn/markdown';

/**
 * Fuse.js over every term, built once per server process (under a millisecond for the glossary)
 * and never sent to the browser: a term's names count most, its long text least.
 */
const fuse = new Fuse(GLOSSARY_TERMS, {
  keys: [
    { name: 'term', weight: 4 },
    { name: 'aka', weight: 4 },
    { name: 'short', weight: 1.5 },
    { name: 'body', weight: 1, getFn: (term) => term.body.map(linkText) },
  ],
  // a match anywhere in a field, not only near its start
  ignoreLocation: true,
  ignoreDiacritics: true,
  threshold: 0.3,
  minMatchCharLength: 2,
  includeMatches: true,
});

/** Fuse's results, best first, with a term whose name or abbreviation is the query on top. */
export function searchGlossary(query: string): TGlossaryHit[] {
  const wanted = query.trim().toLowerCase();
  // 0 for the name, 1 for an abbreviation, 2 for neither
  const rank = ({ item }: TGlossaryHit) => {
    const at = [item.term, ...(item.aka ?? [])].findIndex((n) => n.toLowerCase() === wanted);
    return at === -1 ? 2 : Math.min(at, 1);
  };
  return fuse
    .search(query)
    .map((hit, order) => ({ hit, order, rank: rank(hit) }))
    .sort((a, b) => a.rank - b.rank || a.order - b.order)
    .map(({ hit }) => hit);
}

/** Where Fuse matched `value` of `key` in a hit, as [start, end] ranges (end included). */
export function matchedRanges(
  matches: ReadonlyArray<FuseResultMatch> | undefined,
  key: keyof TGlossaryTerm,
  value: string
): RangeTuple[] {
  return (matches ?? [])
    .filter((m) => m.key === key && m.value === value)
    .flatMap((m) => m.indices ?? []);
}

/** `text` cut at `ranges`, each piece marked if it is in one, with where it starts in `text`. */
export function markRanges(text: string, ranges: ReadonlyArray<RangeTuple>) {
  const pieces: { part: string; at: number; hit: boolean }[] = [];
  let at = 0;
  for (const [from, to] of [...ranges].sort((a, b) => a[0] - b[0])) {
    const start = Math.max(from, at);
    if (to < start) continue;
    if (start > at) pieces.push({ part: text.slice(at, start), at, hit: false });
    pieces.push({ part: text.slice(start, to + 1), at: start, hit: true });
    at = to + 1;
  }
  if (at < text.length) pieces.push({ part: text.slice(at), at, hit: false });
  return pieces;
}
