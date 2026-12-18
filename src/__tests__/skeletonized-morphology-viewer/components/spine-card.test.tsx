import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { SpineCard } from '@/features/skeletonized-morphology-viewer/components/spine-card';
import { DEFAULT_PALETTES } from '@/features/skeletonized-morphology-viewer/helpers';

import { morphology } from '../fixtures';

const renderCard = (onFocus: (() => void) | null) =>
  render(
    <SpineCard
      morphology={morphology()}
      spine={0}
      palette={DEFAULT_PALETTES.light}
      onFocus={onFocus}
      onClose={vi.fn()}
    />
  );

describe('the card of the selected spine', () => {
  it('brings the 3D view back into focus on the spine', () => {
    const onFocus = vi.fn();
    renderCard(onFocus);
    fireEvent.click(screen.getByRole('button', { name: 'Focus on the spine' }));
    expect(onFocus).toHaveBeenCalledOnce();
  });

  it('has no focus button while the 3D view is closed', () => {
    renderCard(null);
    expect(screen.queryByRole('button', { name: 'Focus on the spine' })).toBeNull();
  });
});
