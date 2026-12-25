import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import type { IAppearance } from '@/features/brain-atlas-viewer/types';

vi.mock('@/features/brain-region-hierarchy/hooks/use-brain-region-species', () => ({
  useParentHierarchies: (taxonomyId: string) =>
    taxonomyId === 'NA' ? [{ id: 'human' }, { id: 'mouse' }] : [],
}));
vi.mock('@/features/brain-atlas-viewer/all-species/all-species-atlas-card', () => ({
  AllSpeciesAtlasCard: ({
    hierarchy,
    appearance,
  }: {
    hierarchy: { id: string };
    appearance?: IAppearance;
  }) => <p>{`${hierarchy.id}: ${appearance?.look.name}`}</p>,
}));

import { NoBrain } from '@/features/brain-atlas-viewer/components/no-brain';

describe('NoBrain', () => {
  it('shows the brains a hybrid combines in the colours of their atlas', () => {
    render(<NoBrain taxonomyId="NA" />);
    expect(screen.getByText('human: Atlas colours')).toBeTruthy();
    expect(screen.getByText('mouse: Atlas colours')).toBeTruthy();
  });

  it('says there is no 3D brain for any other species', () => {
    render(<NoBrain taxonomyId="other" />);
    expect(screen.getByText('No 3D brain for this species yet')).toBeTruthy();
  });
});
