import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { GeneratedLocationsLegend } from '@/features/scan-config/components/circuit-viz/morphology-location/generated-legend';

function location(entry: string, index: number) {
  return { section_id: 3, offset: 0.5, entry, index, generated: true };
}

const BACKGROUND = '#ffffff';

describe('GeneratedLocationsLegend', () => {
  it('lists each block once, with how many locations it placed', () => {
    render(
      <GeneratedLocationsLegend
        entries={['random', 'clustered']}
        locations={[location('random', 0), location('clustered', 0), location('random', 1)]}
        backgroundColor={BACKGROUND}
      />
    );

    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'random2',
      'clustered1',
    ]);
  });

  it('keeps a row for a block that failed or placed nothing, with why', () => {
    render(
      <GeneratedLocationsLegend
        entries={['broken', 'empty']}
        locations={[]}
        errors={new Map([['broken', 'Parameter sweeps cannot be previewed']])}
        backgroundColor={BACKGROUND}
      />
    );

    const [broken, empty] = screen.getAllByRole('listitem');
    expect(broken).toHaveTextContent('Parameter sweeps cannot be previewed');
    expect(empty).toHaveTextContent('These parameters place no locations.');
  });

  it("says how many of a block's locations are not drawn", () => {
    render(
      <GeneratedLocationsLegend
        entries={['random']}
        locations={[location('random', 0), location('random', 1), location('random', 2)]}
        drawn={new Map([['random', 1]])}
        backgroundColor={BACKGROUND}
      />
    );

    expect(screen.getByRole('listitem')).toHaveTextContent('1 of 3');
    expect(screen.getByRole('listitem')).toHaveTextContent('2 sit on sections not drawn');
  });

  it('reports a toggle by block, and offers a hidden one back', () => {
    const onToggle = vi.fn();
    render(
      <GeneratedLocationsLegend
        entries={['random', 'clustered']}
        locations={[location('random', 0), location('clustered', 0)]}
        backgroundColor={BACKGROUND}
        hidden={new Set(['clustered'])}
        onToggle={onToggle}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Hide random locations' }));

    expect(onToggle).toHaveBeenCalledWith('random');
    expect(screen.getByRole('button', { name: 'Show clustered locations' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  });

  it('lists an explicit block among the others, in the order given, with its stored count', () => {
    render(
      <GeneratedLocationsLegend
        entries={['random', 'picked', 'clustered']}
        explicit={new Set(['picked'])}
        locations={[
          location('random', 0),
          { section_id: 1, offset: 0.2, entry: 'picked', index: 0 },
          { section_id: 2, offset: 0.2, entry: 'picked', index: 1 },
          location('clustered', 0),
        ]}
        backgroundColor={BACKGROUND}
      />
    );
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'random1',
      'picked2',
      'clustered1',
    ]);
    expect(screen.getByText('Morphology locations')).toBeInTheDocument();
    expect(screen.queryByText('Generated locations')).not.toBeInTheDocument();
  });

  it('shows an empty explicit block with a zero count and no warning', () => {
    render(
      <GeneratedLocationsLegend
        entries={['fresh']}
        explicit={new Set(['fresh'])}
        locations={[]}
        backgroundColor={BACKGROUND}
      />
    );
    expect(screen.getByRole('listitem')).toHaveTextContent('fresh0');
    expect(screen.queryByText('These parameters place no locations.')).not.toBeInTheDocument();
  });

  it('toggles an explicit row like a generated one', () => {
    const onToggle = vi.fn();
    render(
      <GeneratedLocationsLegend
        entries={['picked']}
        explicit={new Set(['picked'])}
        locations={[{ section_id: 1, offset: 0.2, entry: 'picked', index: 0 }]}
        backgroundColor={BACKGROUND}
        onToggle={onToggle}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Hide picked locations' }));
    expect(onToggle).toHaveBeenCalledWith('picked');
  });

  it('draws nothing before any block has been previewed', () => {
    render(<GeneratedLocationsLegend entries={[]} locations={[]} backgroundColor={BACKGROUND} />);

    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
  });
});
