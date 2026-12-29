import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ open: vi.fn() }));

vi.mock('@/components/notification', () => ({ useAppNotification: () => ({ destroy: vi.fn() }) }));
vi.mock('@/features/brain-region-hierarchy/hooks', () => ({
  useWorkspaceHierarchyRegistry: () => ({ changeBulkStoreHierarchySpecies: mocks.open }),
}));
vi.mock('@/features/brain-atlas-viewer/all-species/species-atlas-preview', () => ({
  SpeciesAtlasPreview: () => <canvas data-testid="brain" />,
}));

import { AllSpeciesAtlasCard } from '@/features/brain-atlas-viewer/all-species/all-species-atlas-card';

import type { ComponentProps } from 'react';

const hierarchy = {
  id: 'cat',
  species: { name: 'Felis catus', displayName: 'Cat', taxonomyId: 'NCBITaxon:9685' },
} as unknown as ComponentProps<typeof AllSpeciesAtlasCard>['hierarchy'];

function press(from: [number, number], to: [number, number]) {
  const brain = screen.getByTestId('brain');
  fireEvent.pointerDown(brain, { clientX: from[0], clientY: from[1] });
  fireEvent.pointerUp(brain, { clientX: to[0], clientY: to[1] });
  fireEvent.click(brain, { clientX: to[0], clientY: to[1] });
}

describe('AllSpeciesAtlasCard', () => {
  beforeEach(() => {
    mocks.open.mockClear();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <AllSpeciesAtlasCard hierarchy={hierarchy} />
      </QueryClientProvider>
    );
  });

  it('opens the species from its name and from its brain', () => {
    fireEvent.click(screen.getByRole('button', { name: 'Cat' }));
    expect(mocks.open).toHaveBeenCalledTimes(1);

    press([100, 100], [102, 101]);
    expect(mocks.open).toHaveBeenCalledTimes(2);
    expect(mocks.open).toHaveBeenLastCalledWith('cat');
  });

  it('stays on the page when the brain is only turned', () => {
    press([100, 100], [160, 110]);
    expect(mocks.open).not.toHaveBeenCalled();
  });
});
