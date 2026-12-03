import { describe, expect, it } from 'vitest';

import { SpinyMorphologyPackNoPackReason } from '@/api/small-scale-simulator/cell-morphology/spiny-morphology-pack';
import { MorphologyPackState } from '@/api/small-scale-simulator/circuit/morphology-pack';
import { packNote } from '@/features/skeletonized-morphology-viewer/pack-note';

import type {
  TSpinyMorphologyPackNoPackReason,
  TSpinyMorphologyPackStatus,
} from '@/api/small-scale-simulator/cell-morphology/spiny-morphology-pack';

describe('what the panes say about the pack', () => {
  const ready: TSpinyMorphologyPackStatus = {
    state: MorphologyPackState.Ready,
    size: 40,
    sha256: 'a',
    parts: { morphology: [0, 8], view: [8, 20], full: [20, 40] },
  };
  const refused = (reason: TSpinyMorphologyPackNoPackReason) =>
    packNote({ state: MorphologyPackState.Refused, reason });

  it('says nothing before Bluenaas answers, or once the pack is ready', () => {
    expect(packNote(undefined)).toBeNull();
    expect(packNote(ready)).toBeNull();
  });

  it('says the pack is being prepared, or could not be', () => {
    expect(packNote({ state: MorphologyPackState.Building, queue_position: 2 })).toMatch(
      /^Preparing/
    );
    expect(packNote({ state: MorphologyPackState.Failed })).toBe("Couldn't prepare the morphology");
  });

  it('says why a pack was refused', () => {
    expect(refused(SpinyMorphologyPackNoPackReason.TooLarge)).toMatch(/too large/);
    expect(refused(SpinyMorphologyPackNoPackReason.NoSpines)).toMatch(/no spines/);
    expect(refused(SpinyMorphologyPackNoPackReason.InvalidFile)).toMatch(/can't be read/);
  });
});
