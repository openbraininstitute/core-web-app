import { describe, expect, it } from 'vitest';

import {
  ARBOR_COLORS,
  arborColour,
  ColourBy,
  NEURITE_COLORS,
  OTHER_NEURITE,
  spineTypeCounts,
  stepSection,
} from '@/features/skeletonized-morphology-viewer/helpers';

describe("stepping through an arbor's sections", () => {
  const rows = [3, 7, 9];

  it('starts at the first or the last where none is selected', () => {
    expect(stepSection(rows, null, 1)).toBe(3);
    expect(stepSection(rows, null, -1)).toBe(9);
  });

  it('goes to the next or the previous, wrapping round', () => {
    expect(stepSection(rows, 7, 1)).toBe(9);
    expect(stepSection(rows, 9, 1)).toBe(3);
    expect(stepSection(rows, 3, -1)).toBe(9);
  });

  it('has none to go to in an arbor without sections', () => {
    expect(stepSection([], null, 1)).toBeNull();
  });
});

describe("an arbor's colour", () => {
  it("is its neurite type's, its own, or grey while the spines are coloured", () => {
    expect(arborColour({ index: 0, type: 3 }, ColourBy.Type)).toBe(NEURITE_COLORS[3]);
    expect(arborColour({ index: 0, type: 7 }, ColourBy.Type)).toBe(OTHER_NEURITE);
    expect(arborColour({ index: 11, type: 3 }, ColourBy.Arbor)).toBe(ARBOR_COLORS[1]);
    expect(arborColour({ index: 0, type: 3 }, ColourBy.SpineType)).toBe(OTHER_NEURITE);
  });
});

describe('the spine types of a selection', () => {
  it('are those present, most first', () => {
    expect(
      spineTypeCounts(['mushroom', 'thin', 'stubby'], { spineTypes: [2, 0, 5] }).map((t) => [
        t.name,
        t.count,
      ])
    ).toEqual([
      ['stubby', 5],
      ['mushroom', 2],
    ]);
  });
});
