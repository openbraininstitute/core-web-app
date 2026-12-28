import { describe, expect, it } from 'vitest';

import { normaliseGlossaryQuery } from '@/features/learn/glossary/constants';
import { GLOSSARY_TERMS } from '@/features/learn/glossary/content';
import { matchedRanges, searchGlossary } from '@/features/learn/glossary/search';
import { markRanges } from '@/utils/mark-ranges';

const search = (query: string) => searchGlossary(query, GLOSSARY_TERMS);
const first = (query: string) => search(query)[0]?.item.id;

describe('searchGlossary', () => {
  it.each([
    ['typos', 'morpholgy', 'morphology'],
    ['a word typed halfway', 'bouto', 'bouton-density'],
    ['an exact name before longer names', 'synaptome', 'synaptome'],
    ['a word that is only in the text', 'SONATA', 'circuit'],
  ])('ranks first for %s: %s', (_, query, id) => {
    expect(first(query)).toBe(id);
  });

  it('does not search the addresses of links', () => {
    expect(search('github')).toEqual([]);
  });

  it('ranks the same whatever the case', () => {
    expect(first(normaliseGlossaryQuery('  ME-MODEL '))).toBe(first('me-model'));
  });
});

describe('highlighting', () => {
  it("marks the ranges Fuse matched in a hit's field", () => {
    const [hit] = search('density');
    expect(matchedRanges(hit.matches, 'term', hit.item.term).length).toBeGreaterThan(0);
  });

  it('cuts text at the ranges, keeping where each piece starts', () => {
    expect(markRanges('Neuron density', [[7, 13]])).toEqual([
      { part: 'Neuron ', at: 0, hit: false },
      { part: 'density', at: 7, hit: true },
    ]);
    expect(markRanges('abc', [])).toEqual([{ part: 'abc', at: 0, hit: false }]);
  });
});
