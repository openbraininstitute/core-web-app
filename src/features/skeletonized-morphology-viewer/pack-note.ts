import { match, P } from 'ts-pattern';

import {
  SpinyMorphologyPackNoPackReason,
  type TSpinyMorphologyPackStatus,
} from '@/api/small-scale-simulator/cell-morphology/spiny-morphology-pack';
import { MorphologyPackState } from '@/api/small-scale-simulator/circuit/morphology-pack';

/** What the panes say where the pack isn't ready, or won't be; null before Bluenaas answers and once it is. */
export function packNote(status: TSpinyMorphologyPackStatus | undefined): string | null {
  return match(status)
    .with(
      { state: MorphologyPackState.Building },
      () => 'Preparing the morphology, this takes a few minutes'
    )
    .with({ state: MorphologyPackState.Failed }, () => "Couldn't prepare the morphology")
    .with(
      { state: MorphologyPackState.Refused, reason: SpinyMorphologyPackNoPackReason.TooLarge },
      () => 'This morphology is too large to show'
    )
    .with(
      { state: MorphologyPackState.Refused, reason: SpinyMorphologyPackNoPackReason.NoSpines },
      () => 'This morphology has no spines to show'
    )
    .with({ state: MorphologyPackState.Refused }, () => "This morphology's file can't be read")
    .with(P.union(undefined, { state: MorphologyPackState.Ready }), () => null)
    .exhaustive();
}
