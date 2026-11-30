'use client';

import { useState } from 'react';
import { match, P } from 'ts-pattern';

import {
  SpinyMorphologyPackNoPackReason,
  type TSpinyMorphologyPackStatus,
} from '@/api/small-scale-simulator/cell-morphology/spiny-morphology-pack';
import { MorphologyPackState } from '@/api/small-scale-simulator/circuit/morphology-pack';
import { PaneSpinner, StackedPanes } from '@/features/spike-viewer/spike-statistics/stacked-panes';
import { StackedSplit } from '@/features/spike-viewer/types';

import { ColourBy } from '../helpers';
import { useSpinyMorphology, useSpinyPackStatus } from '../hooks';
import { ArborsPane } from './arbors-pane';
import { SelectionStatistics } from './selection-statistics';

import type { ReactNode } from 'react';
import type { TSelection } from '../types';

const NOTHING_SELECTED: TSelection = { arbor: null, section: null };

/** What the Arbors pane says where the pack cannot be read yet, or at all. */
function packNote(status: TSpinyMorphologyPackStatus | undefined): string | null {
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

function Note({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center px-6 text-center text-sm text-neutral-4">
      {children}
    </div>
  );
}

/**
 * A skeletonized morphology with spines in the results column: its arbors over the statistics of what is selected,
 * the entity's card under them.
 */
export function SpinyMorphologyPanes({
  morphologyId,
  entityCard,
}: {
  morphologyId: string;
  entityCard: ReactNode;
}) {
  const status = useSpinyPackStatus(morphologyId);
  const { data: morphology, isError } = useSpinyMorphology(morphologyId, status);
  const [selection, setSelection] = useState<TSelection>(NOTHING_SELECTED);
  const colourBy = ColourBy.Type;
  const note = isError ? "Couldn't read the morphology" : packNote(status);

  const arbors = match({ note, morphology })
    .with({ note: P.string }, ({ note: text }) => <Note>{text}</Note>)
    .with({ morphology: P.nonNullable }, ({ morphology: m }) => (
      <ArborsPane
        morphology={m}
        selection={selection}
        colourBy={colourBy}
        onSelect={setSelection}
      />
    ))
    .otherwise(() => <PaneSpinner />);

  return (
    <StackedPanes
      split={StackedSplit.File}
      top={{ title: 'Arbors', boxClassName: 'p-3', content: arbors }}
      bottom={{
        title: 'Selection',
        boxClassName: 'overflow-y-auto p-3',
        content: (
          <div className="flex flex-col gap-6" data-testid="spiny-selection-pane">
            {morphology && (
              <SelectionStatistics
                morphology={morphology}
                selection={selection}
                colourBy={colourBy}
              />
            )}
            {entityCard}
          </div>
        ),
      }}
    />
  );
}
