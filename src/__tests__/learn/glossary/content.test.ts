import { describe, expect, it } from 'vitest';

import { GLOSSARY_TERMS, parseGlossary } from '@/features/learn/glossary/content';

const term = (front: string, body = 'Some text.') => `---\n${front}\n---\n\n${body}\n`;

describe('glossary content', () => {
  it('bundles every term file in the repository, A to Z, with nothing broken', () => {
    expect(GLOSSARY_TERMS.length).toBeGreaterThan(100);
    const names = GLOSSARY_TERMS.map((t) => t.term);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
    expect(GLOSSARY_TERMS.find((t) => t.id === 'neuron')?.body.length).toBe(2);
  });

  it('names every bad file in one error', () => {
    const parse = () =>
      parseGlossary({
        './terms/neuron.md': term(
          'term: Neuron\ncategory: Neuroscience\nshort: A cell.\nrelated: [nowhere]'
        ),
        './terms/axon.md': term('term: Axon\ncategory: Biology\nshort: A cable.'),
        './terms/soma.md': 'no front matter',
        './terms/dendrite.md': term('term: Dendrite\ncategory: Neuroscience\nshort: Input.', ''),
      });
    expect(parse).toThrow('neuron.md: related "nowhere" has no file');
    expect(parse).toThrow('axon.md');
    expect(parse).toThrow('soma.md: Error: no front matter');
    expect(parse).toThrow('dendrite.md: Error: no text');
  });
});
