import { describe, expect, it } from 'vitest';

import { SpinyMorphologyPackNoPackReason } from '@/api/small-scale-simulator/cell-morphology/spiny-morphology-pack';
import { MorphologyPackState } from '@/api/small-scale-simulator/circuit/morphology-pack';
import {
  ARBOR_COLORS,
  arborColour,
  arborShown,
  ColourBy,
  NEURITE_COLORS,
  OTHER_NEURITE,
  packNote,
  spineTypeCounts,
  stepSection,
  toggleArbor,
  toggleType,
  typeShown,
} from '@/features/skeletonized-morphology-viewer/helpers';

import type { TSpinyMorphologyPackStatus } from '@/api/small-scale-simulator/cell-morphology/spiny-morphology-pack';
import type { TVisibility } from '@/features/skeletonized-morphology-viewer/types';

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

describe("the key's eyes", () => {
  const arbors = [
    { index: 0, type: 2 },
    { index: 1, type: 3 },
    { index: 2, type: 3 },
  ];
  const all: TVisibility = {
    hiddenTypes: [],
    hiddenArbors: [],
    hiddenSpineTypes: [],
    onlySelected: false,
  };

  it('shows an arbor of a hidden type as hidden, and its eye brings back that arbor alone', () => {
    const typeOff = { ...all, hiddenTypes: [3] };
    expect(arborShown(typeOff, arbors[1])).toBe(false);
    const next = toggleArbor(typeOff, arbors, arbors[1]);
    expect(next.hiddenTypes).toEqual([]);
    expect(next.hiddenArbors).toEqual([2]);
    expect(arborShown(next, arbors[1])).toBe(true);
    expect(arborShown(next, arbors[2])).toBe(false);
  });

  it('hides a shown arbor by itself', () => {
    expect(toggleArbor(all, arbors, arbors[0]).hiddenArbors).toEqual([0]);
  });

  it('shows a type as hidden once all its arbors are, and its eye brings them all back', () => {
    const arborsOff = { ...all, hiddenArbors: [1, 2] };
    expect(typeShown(arborsOff, arbors, 3)).toBe(false);
    expect(typeShown({ ...all, hiddenArbors: [1] }, arbors, 3)).toBe(true);
    const next = toggleType(arborsOff, arbors, 3);
    expect(next.hiddenArbors).toEqual([]);
    expect(next.hiddenTypes).toEqual([]);
  });

  it('hides a shown type', () => {
    expect(toggleType(all, arbors, 2).hiddenTypes).toEqual([2]);
  });
});

describe('what the panes say about the pack', () => {
  const ready: TSpinyMorphologyPackStatus = {
    state: MorphologyPackState.Ready,
    size: 40,
    sha256: 'a',
    parts: { morphology: [0, 8], view: [8, 20], full: [20, 40] },
  };
  const refused = (
    reason: (typeof SpinyMorphologyPackNoPackReason)[keyof typeof SpinyMorphologyPackNoPackReason]
  ) => packNote({ state: MorphologyPackState.Refused, reason }, false);

  it('says nothing before Bluenaas answers, or once the pack is ready', () => {
    expect(packNote(undefined, false)).toBeNull();
    expect(packNote(ready, false)).toBeNull();
  });

  it('says the pack is being prepared, or could not be', () => {
    expect(packNote({ state: MorphologyPackState.Building, queue_position: 2 }, false)).toMatch(
      /^Preparing/
    );
    expect(packNote({ state: MorphologyPackState.Failed }, false)).toBe(
      "Couldn't prepare the morphology"
    );
  });

  it('says why a pack was refused', () => {
    expect(refused(SpinyMorphologyPackNoPackReason.TooLarge)).toMatch(/too large/);
    expect(refused(SpinyMorphologyPackNoPackReason.NoSpines)).toMatch(/no spines/);
    expect(refused(SpinyMorphologyPackNoPackReason.InvalidFile)).toMatch(/can't be read/);
  });

  it('says the morphology could not be read, whatever the pack', () => {
    expect(packNote(ready, true)).toBe("Couldn't read the morphology");
  });
});
