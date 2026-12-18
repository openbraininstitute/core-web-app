import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { MorphologyLocationSizeDict } from '@/features/scan-config/components/color-by/types';
import { ViewerControlsMenu } from '@/features/scan-config/components/color-by/viewer-controls-menu';

import type { ViewerControlsMenuProps } from '@/features/scan-config/components/color-by/viewer-controls-menu';

const MENU: ViewerControlsMenuProps = {
  onCaptureImage: vi.fn(),
  backgroundDark: false,
  onBackgroundDarkChange: vi.fn(),
  hasSavedConfig: false,
  onResetConfig: vi.fn(),
};
describe('ViewerControlsMenu location marker size', () => {
  it('offers Small, Medium and Large, the current one pressed', () => {
    const onChange = vi.fn();
    render(
      <ViewerControlsMenu
        {...MENU}
        morphologyLocationSize={MorphologyLocationSizeDict.Medium}
        onMorphologyLocationSizeChange={onChange}
      />
    );
    fireEvent.click(screen.getByTestId('viewer-settings'));
    expect(screen.getByText('Location marker size')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Medium marker size' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.getByRole('button', { name: 'Small marker size' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Large marker size' }));
    expect(onChange).toHaveBeenCalledWith(MorphologyLocationSizeDict.Large);
    fireEvent.click(screen.getByRole('button', { name: 'Small marker size' }));
    expect(onChange).toHaveBeenLastCalledWith(MorphologyLocationSizeDict.Small);
  });
  it('leaves the control out without a handler', () => {
    render(<ViewerControlsMenu {...MENU} />);
    fireEvent.click(screen.getByTestId('viewer-settings'));
    expect(screen.queryByTestId('viewer-location-marker-size')).toBeNull();
  });
});
