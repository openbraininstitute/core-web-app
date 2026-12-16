import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ViewVariant } from '@/constants';
import SynapseGroupList from '@/features/entities/single-neuron-synaptome/detail-view/elements/list-synapses-configuration';

describe('SynapseGroupList', () => {
  it('shows the shared empty state when there are no synapses', () => {
    render(<SynapseGroupList config={{ synapses: [] }} variant={ViewVariant.Default} />);

    expect(screen.getByTestId('empty-inline')).toHaveTextContent('No synapses found');
  });
});
