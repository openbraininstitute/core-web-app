import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { CANVAS_LIGHT } from '@/features/scan-config/components/color-by/contrast';
import {
  DEFAULT_MORPHOLOGY_LOCATION_SIZE,
  DEFAULT_VIEWER_CONFIG,
  useViewerConfig,
} from '@/features/scan-config/components/color-by/use-viewer-config';
import { ViewerControlsMenu } from '@/features/scan-config/components/color-by/viewer-controls-menu';

import type { ViewerControlsMenuProps } from '@/features/scan-config/components/color-by/viewer-controls-menu';

const MENU: ViewerControlsMenuProps = {
  onCaptureImage: vi.fn(),
  backgroundDark: false,
  onBackgroundDarkChange: vi.fn(),
  hasSavedConfig: false,
  onResetConfig: vi.fn(),
};
const FULL: ViewerControlsMenuProps = {
  ...MENU,
  showAxons: false,
  onToggleAxons: vi.fn(),
  spin: false,
  onToggleSpin: vi.fn(),
  showScalebar: true,
  onToggleScalebar: vi.fn(),
  showZoomSlider: false,
  onToggleZoomSlider: vi.fn(),
  showMorphologyLocationLabels: false,
  onToggleMorphologyLocationLabels: vi.fn(),
  morphologyLocationSize: 'medium',
  onMorphologyLocationSizeChange: vi.fn(),
  neuronOpacity: 1,
  onNeuronOpacityChange: vi.fn(),
};
const open = () => fireEvent.click(screen.getByTestId('viewer-settings'));
describe('ViewerControlsMenu groups', () => {
  it('orders View, Morphology locations, Appearance, with the controls in them', () => {
    render(<ViewerControlsMenu {...FULL} />);
    open();
    const groups = ['view', 'morphology-locations', 'appearance'].map((id) =>
      screen.getByTestId(`viewer-menu-group-${id}`)
    );
    for (let i = 1; i < groups.length; i++)
      expect(groups[i - 1].compareDocumentPosition(groups[i])).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING
      );
    const view = within(groups[0]);
    for (const id of ['axons', 'spin', 'scale-bar', 'zoom-slider'])
      expect(view.getByTestId(`viewer-toggle-${id}`)).toBeInTheDocument();
    expect(within(groups[1]).getByTestId('viewer-toggle-location-labels')).toBeInTheDocument();
    expect(within(groups[1]).getByTestId('viewer-location-marker-size')).toBeInTheDocument();
    expect(within(groups[2]).getByRole('button', { name: 'Dark background' })).toBeInTheDocument();
    expect(within(groups[2]).getByTestId('viewer-slider-neuron-opacity')).toBeInTheDocument();
  });
  it('leaves out the groups that have no controls', () => {
    render(<ViewerControlsMenu {...MENU} />);
    open();
    expect(screen.queryByTestId('viewer-menu-group-view')).toBeNull();
    expect(screen.queryByTestId('viewer-menu-group-morphology-locations')).toBeNull();
    expect(screen.getByTestId('viewer-menu-group-appearance')).toBeInTheDocument();
  });
  it('keeps Capture image outside the groups, calling the same handler', () => {
    const onCaptureImage = vi.fn();
    render(<ViewerControlsMenu {...FULL} onCaptureImage={onCaptureImage} />);
    open();
    const capture = screen.getByTestId('viewer-capture-image');
    expect(capture.closest('section')).toBeNull();
    expect(capture.compareDocumentPosition(screen.getByTestId('viewer-menu-group-view'))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    );
    fireEvent.click(capture);
    expect(onCaptureImage).toHaveBeenCalledTimes(1);
  });
  it('wires the toggles and the dark background', () => {
    const onBackgroundDarkChange = vi.fn();
    const onToggleScalebar = vi.fn();
    const onToggleZoomSlider = vi.fn();
    const onToggleLabels = vi.fn();
    render(
      <ViewerControlsMenu
        {...FULL}
        onBackgroundDarkChange={onBackgroundDarkChange}
        onToggleScalebar={onToggleScalebar}
        onToggleZoomSlider={onToggleZoomSlider}
        onToggleMorphologyLocationLabels={onToggleLabels}
      />
    );
    open();
    fireEvent.click(screen.getByTestId('viewer-toggle-scale-bar'));
    expect(onToggleScalebar.mock.calls[0][0]).toBe(false);
    fireEvent.click(screen.getByTestId('viewer-toggle-zoom-slider'));
    expect(onToggleZoomSlider.mock.calls[0][0]).toBe(true);
    fireEvent.click(screen.getByTestId('viewer-toggle-location-labels'));
    expect(onToggleLabels.mock.calls[0][0]).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Dark background' }));
    expect(onBackgroundDarkChange).toHaveBeenCalledWith(true);
  });
});
describe('viewer defaults', () => {
  it('are the Build Synaptome preferred defaults for every viewer', () => {
    expect(DEFAULT_VIEWER_CONFIG).toMatchObject({
      showAxons: false,
      spin: false,
      showScalebar: true,
      showZoomSlider: false,
      showMorphologyLocationLabels: false,
      morphologyLocationSize: 'medium',
    });
    expect(DEFAULT_MORPHOLOGY_LOCATION_SIZE).toBe('medium');
    expect(DEFAULT_VIEWER_CONFIG.backgroundColor).toBe(CANVAS_LIGHT);
  });
});
describe('useViewerConfig in memory', () => {
  it('starts on the defaults and keeps a chosen value over re-renders of the same circuit', () => {
    const { result, rerender } = renderHook(({ id }) => useViewerConfig(id), {
      initialProps: { id: 'circuit-1' },
    });
    expect(result.current.config.showScalebar).toBe(true);
    act(() => result.current.update({ showScalebar: false, spin: true }));
    rerender({ id: 'circuit-1' });
    expect(result.current.config.showScalebar).toBe(false);
    expect(result.current.config.spin).toBe(true);
  });
});
