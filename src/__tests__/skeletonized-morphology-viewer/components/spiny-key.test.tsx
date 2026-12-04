import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { viewerTheme } from '@/features/scan-config/components/color-by/contrast';
import { SpinyKey } from '@/features/skeletonized-morphology-viewer/components/spiny-key';
import { ColourBy } from '@/features/skeletonized-morphology-viewer/helpers';
import { usePalette } from '@/features/skeletonized-morphology-viewer/hooks';
import { analyse } from '@/features/skeletonized-morphology-viewer/statistics/arbors';

import { neuron, spineTable, TYPE_NAMES } from '../fixtures';

import type {
  TColourBy,
  TSpinyMorphology,
  TViewSettings,
} from '@/features/skeletonized-morphology-viewer/types';

function morphology(): TSpinyMorphology {
  const { points, structure } = neuron();
  const analysis = analyse(points, structure, {
    positions: new Float32Array([10, 0, 1, 30, 0, 1, 0, 10, 4]),
    sections: new Int32Array([1, 1, 3]),
    types: new Uint8Array([0, 1, 0]),
    typeCount: 2,
  });
  const index = { spines: 3, typeNames: TYPE_NAMES } as TSpinyMorphology['index'];
  return { index, base: 0, table: spineTable(), points, structure, analysis };
}

const SETTINGS = {
  somaShown: true,
  spinesShown: true,
  meshShown: true,
  meshColor: 'warm-grey',
  dark: false,
} as TViewSettings;
const update = vi.fn();
const onVisibility = vi.fn();

function Key({ settings }: { settings?: Partial<TViewSettings> }) {
  const [colourBy, setColourBy] = useState<TColourBy>(ColourBy.Type);
  const colours = usePalette(false);
  return (
    <>
      <button type="button" onClick={() => colours.setColour({ kind: 'soma' }, '#123456')}>
        pick
      </button>
      <SpinyKey
        morphology={morphology()}
        colourBy={colourBy}
        onColourBy={setColourBy}
        colours={colours}
        visibility={{
          hiddenTypes: [],
          hiddenArbors: [],
          hiddenSpineTypes: [],
          onlySelected: false,
        }}
        onVisibility={onVisibility}
        settings={{ ...SETTINGS, ...settings }}
        update={update}
        meshAvailable
        theme={viewerTheme(false)}
      />
    </>
  );
}

const colourBy = (name: string) => {
  fireEvent.click(screen.getByTestId('spiny-colour-by'));
  fireEvent.click(screen.getByRole('button', { name }));
};
const swatch = (name: string) =>
  screen.queryByRole('button', { name: `Change the colour of the ${name}` });
const resetButton = () => screen.getByRole('button', { name: 'Reset colours' });

describe('the key of the spiny morphology', () => {
  it('is hidden and shown by the button beside "Colour by"', () => {
    render(<Key />);
    fireEvent.click(screen.getByRole('button', { name: 'Hide what is drawn' }));
    expect(screen.queryByTestId('spiny-key')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show what is drawn' }));
    expect(screen.getByTestId('spiny-key')).toBeInTheDocument();
  });

  it('folds the spine types, and opens them where they are what is coloured', () => {
    render(<Key />);
    expect(screen.queryByTestId('spiny-key-spine-types')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show the spine types' }));
    const types = within(screen.getByTestId('spiny-key-spine-types'));
    expect(types.getByText('mushroom')).toBeInTheDocument();
    expect(swatch('mushroom')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Hide the spine types' }));
    colourBy('Spine type');
    expect(swatch('mushroom')).toBeInTheDocument();
    expect(swatch('basal dendrite')).toBeNull();
  });

  it('has a colour to change per neurite type, or per arbor', () => {
    render(<Key />);
    expect(swatch('basal dendrite')).toHaveStyle({ backgroundColor: '#ff0000' });
    expect(swatch('soma')).toHaveStyle({ backgroundColor: '#444444' });
    colourBy('Arbor');
    expect(swatch('basal 1')).toBeInTheDocument();
    expect(swatch('basal dendrite')).toBeNull();
  });

  it('shows the selected arbor alone by its switch', () => {
    render(<Key />);
    fireEvent.click(screen.getByRole('switch', { name: 'Selected arbor only' }));
    const [change] = onVisibility.mock.lastCall ?? [];
    expect(change({ onlySelected: false })).toEqual({ onlySelected: true });
  });

  it('resets the colours picked, the EM mesh included', () => {
    render(<Key />);
    expect(resetButton()).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'pick' }));
    expect(swatch('soma')).toHaveStyle({ backgroundColor: '#123456' });
    fireEvent.click(resetButton());
    expect(swatch('soma')).toHaveStyle({ backgroundColor: '#444444' });
    expect(update).toHaveBeenCalledWith({ meshColor: 'warm-grey' });
  });

  it('offers a reset where only the EM mesh has another colour', () => {
    render(<Key settings={{ meshColor: 'cobalt' }} />);
    expect(resetButton()).toBeEnabled();
  });

  it("opens the EM viewer's colours from the mesh's dot", () => {
    render(<Key />);
    fireEvent.click(screen.getByTestId('spiny-mesh-color'));
    fireEvent.click(screen.getByRole('button', { name: 'Coral' }));
    expect(update).toHaveBeenCalledWith({ meshColor: 'coral' });
  });
});
