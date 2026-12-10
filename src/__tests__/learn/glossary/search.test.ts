import { describe, expect, it } from 'vitest';

import { normaliseGlossaryQuery } from '@/features/learn/glossary/constants';
import { markRanges, matchedRanges, searchGlossary } from '@/features/learn/glossary/search';

const first = (query: string) => searchGlossary(query)[0]?.item.id;

describe('searchGlossary', () => {
  it.each([
    ['an abbreviation', 'AP', 'action-potential'],
    ['typos', 'actoin potental', 'action-potential'],
    ['a word typed halfway', 'pyram', 'pyramidal-cell'],
    ['an exact name before longer names', 'synapse', 'synapse'],
    ['an exact abbreviation', 'spike', 'action-potential'],
  ])('ranks first for %s: %s', (_, query, id) => {
    expect(first(query)).toBe(id);
  });

  it('puts every exact name first', () => {
    // NEURON, the simulator, has the same name as Neuron
    const top = searchGlossary('neuron')
      .slice(0, 2)
      .map((h) => h.item.id);
    expect(top.sort()).toEqual(['neuron', 'neuron-simulator']);
  });

  it('finds a word that is only in the long text', () => {
    expect(searchGlossary('glutamate').map((h) => h.item.id)).toContain('neurotransmitter');
  });

  it('ranks the same whatever the case, as the cache keys the query in lower case', () => {
    expect(first(normaliseGlossaryQuery('  AP '))).toBe(first('AP'));
  });
});

describe('highlighting', () => {
  it("marks the ranges Fuse matched in a hit's field", () => {
    const [hit] = searchGlossary('potential');
    expect(matchedRanges(hit.matches, 'term', hit.item.term).length).toBeGreaterThan(0);
  });

  it('cuts text at the ranges, keeping where each piece starts', () => {
    expect(markRanges('Action potential', [[7, 15]])).toEqual([
      { part: 'Action ', at: 0, hit: false },
      { part: 'potential', at: 7, hit: true },
    ]);
    expect(markRanges('abc', [])).toEqual([{ part: 'abc', at: 0, hit: false }]);
  });
});
