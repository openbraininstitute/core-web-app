import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { ArborsPane } from '@/features/skeletonized-morphology-viewer/components/arbors-pane';
import { ColourBy, DEFAULT_PALETTES } from '@/features/skeletonized-morphology-viewer/helpers';

import { morphology } from '../fixtures';

import type { TSelection } from '@/features/skeletonized-morphology-viewer/types';

vi.mock('@/features/data-grid/presets/simple-grid', () => ({ SimpleGrid: () => null }));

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
    render(<Pane start={{ arbor: 0, section: 4, spine: null }} />);
    expect(menu()).toHaveTextContent('No spines');
    expect(next()).toBeDisabled();
  });

  it("steps through the section's spines and keeps the section", () => {
    render(<Pane start={{ arbor: 1, section: 1, spine: null }} />);
    expect(menu()).toHaveTextContent('All spines (2)');
    for (const spine of [0, 1, 0]) {
      fireEvent.click(next());
      expect(onSelect).toHaveBeenLastCalledWith({ arbor: 1, section: 1, spine });
    }
    fireEvent.click(screen.getByRole('button', { name: 'Previous spine' }));
    expect(onSelect).toHaveBeenLastCalledWith({ arbor: 1, section: 1, spine: 1 });
    expect(menu()).toHaveTextContent('#1 · thin');
  });

  it('lets go of the spine when the section changes', () => {
    render(<Pane start={{ arbor: 0, section: 3, spine: 2 }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Next section' }));
    expect(onSelect).toHaveBeenLastCalledWith({ arbor: 0, section: 4, spine: null });
  });
});

describe('the section menu of the arbors pane', () => {
  it("gives each section's spine count in the open list, not in the closed menu", () => {
    render(<Pane start={{ arbor: 0, section: 3, spine: null }} />);
    const sections = screen.getByTestId('spiny-section-select');
    expect(sections).toHaveTextContent('3 · order 1 · 5.0 µm');
    expect(sections).not.toHaveTextContent('spine');
    fireEvent.keyDown(sections, { key: 'Enter' });
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual([
      'All sections (3)',
      '2 · order 0 · 10.0 µm0 spines',
      '3 · order 1 · 5.0 µm1 spine',
      '4 · order 1 · 5.0 µm0 spines',
    ]);
  });
});
