import type { TGlossaryHit, TGlossaryTerm } from '@/features/learn/glossary/types';
import 'server-only';

import Fuse, { type FuseResultMatch, type RangeTuple } from 'fuse.js';

import { inlineText } from '@/features/learn/markdown';

/** One Fuse.js index per term list (the list is kept for an hour), never sent to the browser. */
const indexes = new WeakMap<TGlossaryTerm[], Fuse<TGlossaryTerm>>();

function indexFor(terms: TGlossaryTerm[]) {
  let fuse = indexes.get(terms);
  if (!fuse) {
    fuse = new Fuse(terms, {
      // a term's name counts most, its text least
      keys: [
        { name: 'term', weight: 4 },
        { name: 'body', weight: 1, getFn: (term) => term.body.map(inlineText) },
      ],
      // a match anywhere in a field, not only near its start
      ignoreLocation: true,
      ignoreDiacritics: true,
      threshold: 0.3,
      minMatchCharLength: 2,
      includeMatches: true,
    });
    indexes.set(terms, fuse);
  }
  return fuse;
}

/** Fuse's results over `terms`, best first, with a term whose name is the query on top. */
export function searchGlossary(query: string, terms: TGlossaryTerm[]): TGlossaryHit[] {
  const wanted = query.trim().toLowerCase();
  const exact = ({ item }: TGlossaryHit) => (item.term.toLowerCase() === wanted ? 0 : 1);
  return indexFor(terms)
    .search(query)
    .map((hit, order) => ({ hit, order, rank: exact(hit) }))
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
