import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/features/brain-region-hierarchy/hooks/use-brain-region-species', () => ({
  useParentHierarchies: (taxonomyId: string) =>
    taxonomyId === 'NA' ? [{ id: 'human' }, { id: 'mouse' }] : [],
}));
vi.mock('@/features/brain-atlas-viewer/all-species/all-species-atlas-card', () => ({
  AllSpeciesAtlasCard: ({ hierarchy }: { hierarchy: { id: string } }) => <p>{hierarchy.id}</p>,
}));

import { NoBrain } from '@/features/brain-atlas-viewer/components/no-brain';

describe('NoBrain', () => {
  it('shows the brains a hybrid combines', () => {
    render(<NoBrain taxonomyId="NA" />);
    expect(screen.getByText('human')).toBeTruthy();
    expect(screen.getByText('mouse')).toBeTruthy();
  });

  it('says there is no 3D brain for any other species', () => {
    render(<NoBrain taxonomyId="other" />);
    expect(screen.getByText('No 3D brain for this species yet')).toBeTruthy();
  });
});
