import { describe, expect, it } from 'vitest';

import { GLOSSARY_TERMS, parseGlossary } from '@/features/learn/glossary/content';
import { inlineParts, inlineText } from '@/features/learn/markdown';

const term = (front: string, body = 'Some text.') => `---\n${front}\n---\n\n${body}\n`;

/** The old Help glossary's Sanity entries (`glossaryItem`), by name. */
const OLD_NAMES = [
  'Bouton density',
  'Circuit',
  'E-model',
  'E-type',
  'Experimental Data',
  'Ion channel electrophysiology',
  'Ion channel model',
  'M-type',
  'ME-model',
  'Model Data',
  'Morphology',
  'Neuron density',
  'Single Cell Electrophysiology',
  'Synapse per connection',
  'Synaptome',
  'Synaptome (legacy)',
];

describe('glossary content', () => {
  it('holds exactly the old Help glossary entries, A to Z, in its Data and Artifact sections', () => {
    expect(GLOSSARY_TERMS.map((t) => t.term)).toEqual(OLD_NAMES);
    const dataTypes = GLOSSARY_TERMS.filter((t) => t.category === 'Data');
    expect(dataTypes.map((t) => t.term)).toEqual(['Experimental Data', 'Model Data']);
    expect(GLOSSARY_TERMS.every((t) => t.type && t.status === 'Available')).toBe(true);
  });

  it("keeps Circuit's list of circuit types as one list paragraph", () => {
    const circuit = GLOSSARY_TERMS.find((t) => t.id === 'circuit');
    expect(circuit?.body).toHaveLength(2);
    expect(circuit?.body[1].split('\n')).toHaveLength(7);
  });

  it('cuts a paragraph into text, bold parts and Markdown links', () => {
    const para =
      '**Whole brain**: see [NeuroM](https://github.com/x/NeuroM) and [TMD](https://t.io). Done [not](a link).';
    expect(inlineParts(para)).toEqual([
      { text: 'Whole brain', strong: true },
      { text: ': see ' },
      { text: 'NeuroM', href: 'https://github.com/x/NeuroM' },
      { text: ' and ' },
      { text: 'TMD', href: 'https://t.io' },
      { text: '. Done [not](a link).' },
    ]);
    expect(inlineText(para)).toBe('Whole brain: see NeuroM and TMD. Done [not](a link).');
    expect(inlineText('- **A**: one\n- **B**: two')).toBe('A: one\nB: two');
  });

  it('names every bad file in one error', () => {
    const parse = () =>
      parseGlossary({
        './terms/experimental-data.md': term(
          'term: Experimental Data\ncategory: Data\ntype: Experimental\nstatus: Available'
        ),
        './terms/axon.md': term('term: Axon\ncategory: Biology\ntype: Model\nstatus: Available'),
        './terms/soma.md': 'no front matter',
        './terms/dendrite.md': term(
          'term: Dendrite\ncategory: Artifact\ntype: Model\nstatus: Available',
          ''
        ),
        './terms/spine.md': term('term: Spine\ncategory: Artifact\nshort: A bump.'),
      });
    expect(parse).toThrow('axon.md');
    expect(parse).toThrow('soma.md: Error: no front matter');
    expect(parse).toThrow('dendrite.md: Error: no text');
    expect(parse).toThrow('spine.md');
  });
});
