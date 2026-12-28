import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const downloads = vi.hoisted(() => ({ save: vi.fn() }));

vi.mock('@/features/scan-config/components/shared/3d-viewer', () => ({
  downloadCircuitImage: downloads.save,
}));

import { BrainActions } from '@/features/brain-atlas-viewer/components/brain-actions';
import { BrainAngle } from '@/features/brain-atlas-viewer/constants';
import { CANVAS_DARK, CANVAS_LIGHT } from '@/features/scan-config/components/color-by/contrast';

import type { TBrainActions } from '@/features/brain-atlas-viewer/types';

const onFullScreenToggle = vi.fn();

const show = (changes: Partial<TBrainActions> = {}, isFullScreen = false) => {
  const actions: TBrainActions = {
    recenter: vi.fn(),
    lookFrom: vi.fn(),
    capture: vi.fn(),
    isSpinning: false,
    setSpinning: vi.fn(),
    ...changes,
  };
  render(
    <BrainActions
      actions={actions}
      pictureName="Mus musculus Thalamus"
      isFullScreen={isFullScreen}
      onFullScreenToggle={onFullScreenToggle}
    />
  );
  fireEvent.keyDown(screen.getByRole('button', { name: 'Actions' }), { key: 'Enter' });
  return actions;
};

describe('BrainActions', () => {
  beforeEach(() => downloads.save.mockClear());

  it('lists every action with its icon and title', () => {
    show();
    const items = screen.getAllByRole('menuitem');
    expect(items.map(({ textContent }) => textContent)).toEqual([
      'Full screen',
      'Recenter',
      'Capture image',
      'Rotate',
      'Front view',
      'Side view',
      'Top view',
    ]);
    expect(items.every((item) => item.querySelector('svg'))).toBe(true);
  });

  it.each([
    { isFullScreen: false, name: 'Full screen' },
    { isFullScreen: true, name: 'Exit full screen' },
  ])('offers "$name"', ({ isFullScreen, name }) => {
    onFullScreenToggle.mockClear();
    show({}, isFullScreen);
    fireEvent.click(screen.getByRole('menuitem', { name }));
    expect(onFullScreenToggle).toHaveBeenCalledOnce();
  });

  it('recenters the camera', () => {
    const { recenter } = show();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Recenter' }));
    expect(recenter).toHaveBeenCalledOnce();
  });

  it.each([
    { isDark: true, canvas: CANVAS_DARK },
    { isDark: false, canvas: CANVAS_LIGHT },
  ])('saves the picture under the region name and says so', ({ isDark, canvas }) => {
    const image = document.createElement('canvas');
    show({ capture: () => ({ image, isDark }) });
    fireEvent.click(screen.getByRole('menuitem', { name: 'Capture image' }));
    expect(downloads.save).toHaveBeenCalledWith(image, 'Mus musculus Thalamus', canvas);
    expect(screen.getByRole('button', { name: 'Image saved' })).toBeInTheDocument();
  });

  it('saves nothing while there is no brain', () => {
    show();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Capture image' }));
    expect(downloads.save).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Image saved' })).not.toBeInTheDocument();
  });

  it.each(Object.values(BrainAngle))('looks from the %s', (angle) => {
    const { lookFrom } = show();
    fireEvent.click(screen.getByTestId(`brain-angle-${angle}`));
    expect(lookFrom).toHaveBeenCalledWith(angle);
  });

  it('starts and stops the rotation', () => {
    const { setSpinning } = show({ isSpinning: true });
    fireEvent.click(screen.getByRole('menuitem', { name: 'Stop rotating' }));
    expect(setSpinning).toHaveBeenCalledWith(false);
  });
});
