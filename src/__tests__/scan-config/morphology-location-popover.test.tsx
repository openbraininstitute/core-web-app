import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  MorphologyLocationPopover,
  usedByText,
} from '@/features/scan-config/components/circuit-viz/morphology-location/popover';
import { MorphologyLocationPickModeDict } from '@/features/scan-config/components/model-preview/morphology-locations-block';

import type { LocationHover } from '@/features/scan-config/components/circuit-viz/morphology-location/use-location-selection';

const hover = {
  kind: 'selected',
  screen: { x: 0.3, y: 0.5 },
  offset: 0.25,
  sonataSectionId: 4,
  entry: 'block_a',
  index: 0,
  generated: true,
} as LocationHover;

function renderPopover(usedBy?: Parameters<typeof MorphologyLocationPopover>[0]['usedBy']) {
  render(
    <MorphologyLocationPopover
      hover={hover}
      pickMode={MorphologyLocationPickModeDict.Create}
      blockType={null}
      usedBy={usedBy}
    />
  );
}

describe('MorphologyLocationPopover "Used by"', () => {
  it('has no row in forms without synapse groups', () => {
    renderPopover(undefined);
    expect(screen.queryByText('Used by')).not.toBeInTheDocument();
  });
  it('says when no synapse group uses the block', () => {
    renderPopover([]);
    expect(screen.getByText('No synapse group')).toBeInTheDocument();
  });
  it('lists one group with its model, and several in order', () => {
    expect(usedByText([{ group: 'exc', model: 'AMPA_NMDA' }])).toBe('exc (AMPA_NMDA)');
    renderPopover([
      { group: 'exc_group', model: 'AMPA_NMDA' },
      { group: 'inh_group', model: 'GABA' },
    ]);
    expect(screen.getByText('exc_group (AMPA_NMDA), inh_group (GABA)')).toBeInTheDocument();
  });
  it('names a group without a model on its own, and truncates after three', () => {
    const uses = ['a', 'b', 'c', 'd', 'e'].map((group) => ({ group, model: 'M' }));
    expect(usedByText(uses)).toBe('a (M), b (M), c (M), +2 more');
    expect(usedByText([{ group: 'solo' }])).toBe('solo');
  });
});
