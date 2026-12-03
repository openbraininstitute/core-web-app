import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { ArborsPane } from '@/features/skeletonized-morphology-viewer/components/arbors-pane';
import { ColourBy, DEFAULT_PALETTES } from '@/features/skeletonized-morphology-viewer/helpers';
import { analyse } from '@/features/skeletonized-morphology-viewer/statistics/arbors';

import { FIELDS, neuron, spineTable, TYPE_NAMES } from '../fixtures';

import type {
  TPackIndex,
  TSelection,
  TSpinyMorphology,
} from '@/features/skeletonized-morphology-viewer/types';

vi.mock('@/features/data-grid/presets/simple-grid', () => ({ SimpleGrid: () => null }));

function morphology(): TSpinyMorphology {
  const { points, structure } = neuron();
  const analysis = analyse(points, structure, {
    positions: new Float32Array([10, 0, 1, 30, 0, 1, 0, 10, 4]),
    sections: new Int32Array([1, 1, 3]),
    types: new Uint8Array([0, 1, 0]),
    typeCount: 2,
  });
  const index = { spines: 3, fields: FIELDS, typeNames: TYPE_NAMES } as TPackIndex;
  return { index, base: 0, table: spineTable(), points, structure, analysis };
}

const shown = morphology();
const onSelect = vi.fn();

function Pane({ start }: { start: TSelection }) {
  const [selection, setSelection] = useState(start);
  return (
    <ArborsPane
      morphology={shown}
      selection={selection}
      colourBy={ColourBy.Type}
      palette={DEFAULT_PALETTES.light}
      onSelect={(next) => {
        onSelect(next);
        setSelection(next);
      }}
    />
  );
}

const menu = () => screen.getByTestId('spiny-spine-select');
const next = () => screen.getByRole('button', { name: 'Next spine' });

describe('the spine menu of the arbors pane', () => {
  it('waits for a section', () => {
    render(<Pane start={{ arbor: 0, section: null, spine: null }} />);
    expect(menu()).toHaveTextContent('Select a section first');
    expect(menu()).toBeDisabled();
    expect(next()).toBeDisabled();
  });

  it('says where a section has none', () => {
    render(<Pane start={{ arbor: 1, section: 4, spine: null }} />);
    expect(menu()).toHaveTextContent('No spines');
    expect(next()).toBeDisabled();
  });

  it("steps through the section's spines and keeps the section", () => {
    render(<Pane start={{ arbor: 0, section: 1, spine: null }} />);
    expect(menu()).toHaveTextContent('All spines (2)');
    for (const spine of [0, 1, 0]) {
      fireEvent.click(next());
      expect(onSelect).toHaveBeenLastCalledWith({ arbor: 0, section: 1, spine });
    }
    fireEvent.click(screen.getByRole('button', { name: 'Previous spine' }));
    expect(onSelect).toHaveBeenLastCalledWith({ arbor: 0, section: 1, spine: 1 });
    expect(menu()).toHaveTextContent('#1 · thin');
  });

  it('lets go of the spine when the section changes', () => {
    render(<Pane start={{ arbor: 1, section: 3, spine: 2 }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Next section' }));
    expect(onSelect).toHaveBeenLastCalledWith({ arbor: 1, section: 4, spine: null });
  });
});
