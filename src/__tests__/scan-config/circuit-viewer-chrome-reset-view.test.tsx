import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { CircuitViewerChrome } from '@/features/scan-config/components/color-by/circuit-viewer-chrome';

import type { ViewerControlsMenuProps } from '@/features/scan-config/components/color-by/viewer-controls-menu';

const MENU: ViewerControlsMenuProps = {
  onCaptureImage: vi.fn(),
  backgroundDark: false,
  onBackgroundDarkChange: vi.fn(),
  hasSavedConfig: false,
  onResetConfig: vi.fn(),
};

describe('CircuitViewerChrome re-centre button', () => {
  it('calls onResetView from the left cluster', () => {
    const onResetView = vi.fn();
    render(<CircuitViewerChrome vizActive viz={{ menu: MENU, onResetView }} />);

    const button = screen.getByTestId('viewer-reset-view');
    expect(screen.getByTestId('viewer-chrome-left')).toContainElement(button);
    fireEvent.click(button);
    expect(onResetView).toHaveBeenCalledOnce();
  });

  it('stands down in a view that is not the 3D one', () => {
    render(<CircuitViewerChrome vizActive={false} viz={{ menu: MENU, onResetView: vi.fn() }} />);

    expect(screen.getByTestId('viewer-reset-view').closest('[inert]')).not.toBeNull();
  });

  it('is left out where the host offers no 3D chrome at all', () => {
    render(<CircuitViewerChrome vizActive />);

    expect(screen.queryByTestId('viewer-reset-view')).toBeNull();
  });
});

describe('CircuitViewerChrome morphology-location help', () => {
  it('shows the help button only where the host says picking is on', () => {
    const { rerender } = render(
      <CircuitViewerChrome
        vizActive
        viz={{ menu: MENU, onResetView: vi.fn(), morphologyLocationsInteractive: true }}
      />
    );
    expect(screen.getByRole('button', { name: 'Morphology location controls' })).toBeTruthy();

    rerender(
      <CircuitViewerChrome
        vizActive
        viz={{ menu: MENU, onResetView: vi.fn(), morphologyLocationsInteractive: false }}
      />
    );
    expect(screen.queryByRole('button', { name: 'Morphology location controls' })).toBeNull();
  });
});
