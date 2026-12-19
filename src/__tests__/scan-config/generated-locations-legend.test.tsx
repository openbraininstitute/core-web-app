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

describe('GeneratedLocationsLegend usage and sweep hints', () => {
  const one = [location('random', 0)];
  it('says how many synapse groups use a block, singular and plural', () => {
    render(
      <GeneratedLocationsLegend
        entries={['a', 'b']}
        locations={[location('a', 0), location('b', 0)]}
        groupCounts={
          new Map([
            ['a', 1],
            ['b', 2],
          ])
        }
        backgroundColor={BACKGROUND}
      />
    );
    const [a, b] = screen.getAllByRole('listitem');
    expect(a).toHaveTextContent('1 · 1 group');
    expect(a).not.toHaveTextContent('1 groups');
    expect(b).toHaveTextContent('1 · 2 groups');
    expect(screen.queryByText('Not used by any synapse group')).not.toBeInTheDocument();
  });
  it('warns when no group uses a block, and joins it to an existing warning', () => {
    render(
      <GeneratedLocationsLegend
        entries={['random', 'empty']}
        locations={one}
        groupCounts={
          new Map([
            ['random', 0],
            ['empty', 0],
          ])
        }
        backgroundColor={BACKGROUND}
      />
    );
    const [random, empty] = screen.getAllByRole('listitem');
    expect(random).toHaveTextContent('Not used by any synapse group');
    expect(empty).toHaveTextContent(
      'These parameters place no locations. Not used by any synapse group'
    );
  });
  it('lets a preview error lead, with the unused note after it', () => {
    render(
      <GeneratedLocationsLegend
        entries={['broken']}
        locations={[]}
        errors={new Map([['broken', 'Bad parameters']])}
        groupCounts={new Map([['broken', 0]])}
        backgroundColor={BACKGROUND}
      />
    );
    expect(screen.getByRole('listitem').textContent).toContain(
      'Bad parameters Not used by any synapse group'
    );
  });
  describe('sweep indicator and row navigation', () => {
    const dim = (label: string, values: string[], selected = 0) => ({
      key: label,
      label,
      values,
      selected,
    });
    const locations = [location('random', 0)];
    const renderLegend = (props: Record<string, unknown> = {}) =>
      render(
        <GeneratedLocationsLegend
          entries={['random']}
          locations={locations}
          backgroundColor={BACKGROUND}
          {...props}
        />
      );
    const indicator = () => screen.getByRole('note');

    it('has no indicator without a sweep', () => {
      renderLegend({ sweeps: new Map() });
      expect(screen.queryByRole('note')).toBeNull();
    });
    it('shows the configuration count beside the count, and lists values in the tooltip', async () => {
      renderLegend({
        sweeps: new Map([['random', [dim('Number of locations', ['2,000', '40', '20'])]]]),
      });
      expect(screen.getByRole('listitem')).toHaveTextContent('random13');
      fireEvent.focus(indicator());
      const tip = (await screen.findAllByText('Parameter sweep'))[0];
      expect(tip).toBeInTheDocument();
      const selected = (await screen.findAllByText('2,000'))[0];
      expect(selected).toHaveAttribute('aria-current', 'true');
      expect(screen.queryAllByText('40')[0]).not.toHaveAttribute('aria-current');
    });
    it('follows the selection and multiplies dimensions', async () => {
      const sweeps = (selected: number) =>
        new Map([
          [
            'random',
            [
              dim('Number of locations', ['2,000', '40', '20'], selected),
              dim('Clusters', ['1', '2']),
            ],
          ],
        ]);
      const { rerender } = renderLegend({ sweeps: sweeps(0) });
      expect(indicator()).toHaveTextContent('6');
      rerender(
        <GeneratedLocationsLegend
          entries={['random']}
          locations={locations}
          backgroundColor={BACKGROUND}
          sweeps={sweeps(1)}
        />
      );
      fireEvent.focus(indicator());
      expect((await screen.findAllByText('40'))[0]).toHaveAttribute('aria-current', 'true');
      expect(screen.getAllByText(/Number of locations:/).length).toBeGreaterThan(0);
      expect(screen.getAllByText(/Clusters:/).length).toBeGreaterThan(0);
      expect(screen.getAllByText('6 configurations in total').length).toBeGreaterThan(0);
    });
    it('shows no stale count while pending or after a failure, and keeps the warning', () => {
      renderLegend({ errors: new Map([['random', 'Bad parameters']]) });
      expect(screen.getByRole('listitem').textContent).toContain('random–');
      expect(screen.getByRole('listitem').textContent).toContain('Bad parameters');
    });
    it('shows a dash while pending', () => {
      renderLegend({ pending: new Set(['random']) });
      expect(screen.getByRole('listitem').textContent).toContain('random–');
    });
    it('opens the block from the name only, without framing or toggling', async () => {
      const onOpen = vi.fn();
      const onFocus = vi.fn();
      const onToggle = vi.fn();
      renderLegend({
        onOpen,
        onFocus,
        onToggle,
        focusable: new Set(['random']),
        sweeps: new Map([['random', [dim('Number of locations', ['2,000', '40'])]]]),
      });
      fireEvent.click(indicator());
      fireEvent.focus(indicator());
      expect(onOpen).not.toHaveBeenCalled();
      expect(onFocus).not.toHaveBeenCalled();
      expect(onToggle).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole('button', { name: 'Open random' }));
      expect(onOpen).toHaveBeenCalledWith('random');
      expect(onFocus).not.toHaveBeenCalled();
      expect(onToggle).not.toHaveBeenCalled();
    });
    it('keeps the name plain without onOpen', () => {
      renderLegend();
      expect(screen.queryByRole('button', { name: 'Open random' })).toBeNull();
    });
  });
  it('is unchanged without synapse groups', () => {
    render(
      <GeneratedLocationsLegend entries={['random']} locations={one} backgroundColor={BACKGROUND} />
    );
    expect(screen.getByRole('listitem').textContent).toBe('random1');
  });
  describe('focus button', () => {
    const rows = [location('random', 0), location('clustered', 0)];
    const button = (name: string) => screen.getByRole('button', { name });
    it('is not there without a handler', () => {
      render(
        <GeneratedLocationsLegend
          entries={['random']}
          locations={rows}
          backgroundColor={BACKGROUND}
        />
      );
      expect(screen.queryByRole('button', { name: /^Focus on/ })).toBeNull();
    });
    it('frames the block of its row, beside the eye, with a tooltip and a name', () => {
      const onFocus = vi.fn();
      render(
        <GeneratedLocationsLegend
          entries={['random', 'clustered']}
          locations={rows}
          focusable={new Set(['random', 'clustered'])}
          onFocus={onFocus}
          backgroundColor={BACKGROUND}
        />
      );
      const focus = button('Focus on clustered locations');
      expect(focus).toHaveAttribute('title', 'Focus on these locations');
      expect(focus).toBeEnabled();
      expect(focus.nextElementSibling).toBe(button('Hide clustered locations'));
      fireEvent.click(focus);
      expect(onFocus).toHaveBeenCalledExactlyOnceWith('clustered');
    });
    it('is off for a hidden block, one with no locations, and one with none drawn', () => {
      const onFocus = vi.fn();
      render(
        <GeneratedLocationsLegend
          entries={['hidden', 'empty', 'offscreen', 'ok']}
          explicit={new Set(['stored'])}
          locations={[location('hidden', 0), location('offscreen', 0), location('ok', 0)]}
          drawn={new Map([['offscreen', 0]])}
          hidden={new Set(['hidden'])}
          focusable={new Set(['ok', 'offscreen'])}
          onFocus={onFocus}
          backgroundColor={BACKGROUND}
        />
      );
      for (const entry of ['hidden', 'empty', 'offscreen']) {
        const off = button(`Focus on ${entry} locations`);
        expect(off).toBeDisabled();
        fireEvent.click(off);
      }
      expect(button('Focus on hidden locations')).toHaveAttribute(
        'title',
        'Show these locations to focus on them'
      );
      expect(button('Focus on empty locations')).toHaveAttribute(
        'title',
        'No locations to focus on'
      );
      expect(button('Focus on ok locations')).toBeEnabled();
      expect(onFocus).not.toHaveBeenCalled();
    });
    it('adds no text to the row', () => {
      render(
        <GeneratedLocationsLegend
          entries={['random']}
          locations={[location('random', 0)]}
          onFocus={vi.fn()}
          backgroundColor={BACKGROUND}
        />
      );
      expect(screen.getByRole('listitem').textContent).toBe('random1');
    });
  });
});
