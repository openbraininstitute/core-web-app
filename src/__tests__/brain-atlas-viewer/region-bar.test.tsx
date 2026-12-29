import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { RegionBar } from '@/features/brain-atlas-viewer/components/region-bar';

const NOTE = 'Anatomy only. Data is linked to the whole brain.';

const show = (props: { isAnatomyOnly?: boolean; onLeave?: () => void }) =>
  render(
    <RegionBar
      region={{ id: 'lobe', name: 'Vertical lobe', color: '#ff0000' }}
      exploreRef={null}
      onExplore={vi.fn()}
      {...props}
    />
  );

describe('RegionBar', () => {
  it('says that a part without data of its own is anatomy only', () => {
    show({ isAnatomyOnly: true, onLeave: vi.fn() });
    expect(screen.getByText(NOTE)).toBeTruthy();
    expect(screen.getByTestId('brain-region-explore').textContent).toBe('Explore whole brain');
  });

  it('says nothing of the kind for a region of the atlas', () => {
    show({ onLeave: vi.fn() });
    expect(screen.queryByText(NOTE)).toBeNull();
    expect(screen.getByTestId('brain-region-explore').textContent).toBe('Explore region');
  });

  it('says nothing of the kind for the whole brain', () => {
    show({ isAnatomyOnly: true });
    expect(screen.queryByText(NOTE)).toBeNull();
  });
});
