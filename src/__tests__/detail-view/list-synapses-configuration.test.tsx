import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ViewVariant } from '@/constants';
import SynapseGroupList from '@/features/entities/single-neuron-synaptome/detail-view/elements/list-synapses-configuration';

describe('SynapseGroupList', () => {
  it('shows the shared empty state, in white on the dark panel, when there are no synapses', () => {
    render(<SynapseGroupList config={{ synapses: [] }} variant={ViewVariant.Default} />);

    const empty = screen.getByTestId('empty-inline');
    const message = screen.getByText('No synapses found');
    expect(empty).toContainElement(message);
    expect(message.parentElement).toHaveClass('text-white/70');
    expect(empty.innerHTML).not.toContain('text-primary-3');
  });
});
