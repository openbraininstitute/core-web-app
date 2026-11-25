import {
  RiCameraLine,
  RiEqualizerLine,
  RiLoopRightLine,
  RiNodeTree,
  RiResetLeftLine,
  RiSunLine,
} from '@remixicon/react';

import { AxonIcon } from '@/components/icons/Axon';
import { RulerMeasure } from '@/components/icons/RulerMeasure';
import { SelectionBackground } from '@/components/icons/SelectionBackgroundThin';
import { TooltipIcon } from '@/components/icons/Tooltip';
import { ZoomInArea } from '@/components/icons/ZoomInArea';
import { DEFAULT_ELECTRODE_RADIUS } from '@/features/scan-config/components/color-by/use-viewer-config';

import {
  BackgroundToggle,
  ChromeMenu,
  MenuButton,
  MenuRow,
  MenuSlider,
  SegmentedToggle,
  ViewerSwitch,
} from './chrome-menu';

import type { ReactNode } from 'react';
import type { MorphologyLocationSize } from './types';

export interface ViewerControlsMenuProps {
  /** capture a PNG of the circuit canvas (excludes gizmo, scalebar, chrome) */
  onCaptureImage: () => void;
  backgroundDark: boolean;
  onBackgroundDarkChange: (dark: boolean) => void;
  /** axons toggle — omit for viewers that have no axons (point cloud) */
  showAxons?: boolean;
  onToggleAxons?: (value: boolean) => void;
  /** the cells as morphologies and not soma points; omit where a circuit is not offered both */
  showMorphologies?: boolean;
  onToggleMorphologies?: (value: boolean) => void;
  /** why the cells cannot be switched to morphologies yet, or ever: the switch is shown off and disabled with it */
  morphologiesNote?: string;
  /** neuron / soma opacity (0–1); omit to hide the control */
  neuronOpacity?: number;
  onNeuronOpacityChange?: (value: number) => void;
  /** multiplier on the soma radius; omit for viewers that draw morphologies */
  somaSizeScale?: number;
  onSomaSizeScaleChange?: (value: number) => void;
  /** how long a replayed spike stays lit, in wall-clock seconds; omit without a replay */
  spikeAfterglowInSeconds?: number;
  onSpikeAfterglowChange?: (seconds: number) => void;
  /** whether replayed spikes give off light; omit without a replay */
  spikeGlow?: boolean;
  onToggleSpikeGlow?: (value: boolean) => void;
  /** electrode location overlays — omit when none are available */
  showElectrodes?: boolean;
  onToggleElectrodes?: (value: boolean) => void;
  /** electrode marker radius (world units); omit when electrodes unavailable */
  electrodeRadius?: number;
  onElectrodeRadiusChange?: (value: number) => void;
  /** morphology-location marker size (a multiplier on the automatic sizes); omit when picking is not active */
  morphologyLocationSize?: MorphologyLocationSize;
  onMorphologyLocationSizeChange?: (value: MorphologyLocationSize) => void;
  /** `Type[section]` tags beside each location; omit when picking is not active */
  showMorphologyLocationLabels?: boolean;
  onToggleMorphologyLocationLabels?: (value: boolean) => void;
  /** zoom slider over the canvas */
  showZoomSlider?: boolean;
  onToggleZoomSlider?: (value: boolean) => void;
  /** scalebar down the side of the canvas */
  showScalebar?: boolean;
  onToggleScalebar?: (value: boolean) => void;
  /** the view turning slowly on its own */
  spin?: boolean;
  onToggleSpin?: (value: boolean) => void;
  /** reset-config toggle is shown only when a saved config exists for this circuit */
  hasSavedConfig: boolean;
  onResetConfig: () => void;
  className?: string;
}

/**
 * settings popover matching the mockup's left menu. the trigger is a gear that
 * turns into a close (✕) icon while the menu is open; the menu opens to the
 * right of the trigger
 */
export function ViewerControlsMenu({
  onCaptureImage,
  backgroundDark,
  onBackgroundDarkChange,
  showAxons,
  onToggleAxons,
  showMorphologies,
  onToggleMorphologies,
  morphologiesNote,
  neuronOpacity,
  onNeuronOpacityChange,
  somaSizeScale,
  onSomaSizeScaleChange,
  spikeAfterglowInSeconds,
  onSpikeAfterglowChange,
  spikeGlow,
  onToggleSpikeGlow,
  showElectrodes,
  onToggleElectrodes,
  electrodeRadius,
  morphologyLocationSize,
  onMorphologyLocationSizeChange,
  showMorphologyLocationLabels,
  onToggleMorphologyLocationLabels,
  showZoomSlider,
  onToggleZoomSlider,
  showScalebar,
  onToggleScalebar,
  spin,
  onToggleSpin,
  onElectrodeRadiusChange,
  hasSavedConfig,
  onResetConfig,
  className,
}: ViewerControlsMenuProps) {
  const hasView = !!(
    onToggleMorphologies ||
    morphologiesNote ||
    onToggleAxons ||
    onToggleElectrodes ||
    onToggleSpin ||
    onToggleScalebar ||
    onToggleZoomSlider
  );
  const hasLocations = !!(
    onToggleMorphologyLocationLabels ||
    (onMorphologyLocationSizeChange && morphologyLocationSize !== undefined)
  );
  return (
    <ChromeMenu
      label="Viewer settings"
      testId="viewer-settings"
      icon={<RiEqualizerLine className="size-4 shrink-0" />}
      className={className}
      contentClassName="max-h-(--radix-popover-content-available-height) overflow-y-auto"
    >
      {(close) => (
        <>
          {/* an action, not a setting: apart from the groups by one faint rule */}
          <div className="mb-0.5 border-b border-neutral-100 pb-1">
            <MenuButton
              icon={<RiCameraLine className="size-4 shrink-0" />}
              label="Capture image"
              testId="viewer-capture-image"
              onClick={() => {
                close();
                onCaptureImage();
              }}
            />
          </div>
          <MenuSection label="View" visible={hasView}>
            {(onToggleMorphologies || morphologiesNote) && (
              <MenuRow
                label={
                  morphologiesNote ? (
                    <span className="flex flex-col">
                      Morphologies
                      <span
                        data-testid="viewer-morphologies-note"
                        className="text-xs text-neutral-500"
                      >
                        {morphologiesNote}
                      </span>
                    </span>
                  ) : (
                    'Morphologies'
                  )
                }
                icon={<RiNodeTree className="size-4 shrink-0" />}
              >
                <ViewerSwitch
                  testId="viewer-toggle-morphologies"
                  checked={!morphologiesNote && !!showMorphologies}
                  disabled={!!morphologiesNote}
                  onChange={onToggleMorphologies ?? (() => {})}
                />
              </MenuRow>
            )}
            {onToggleAxons && (
              <MenuRow label="Axons" icon={<AxonIcon className="size-4 shrink-0" />}>
                <ViewerSwitch
                  testId="viewer-toggle-axons"
                  checked={!!showAxons}
                  onChange={onToggleAxons}
                />
              </MenuRow>
            )}
            {onToggleElectrodes && (
              <MenuRow label="Electrodes" icon={<ElectrodesIcon className="size-4 shrink-0" />}>
                <ViewerSwitch
                  testId="viewer-toggle-electrodes"
                  checked={!!showElectrodes}
                  onChange={onToggleElectrodes}
                />
              </MenuRow>
            )}
            {onElectrodeRadiusChange &&
              electrodeRadius !== undefined &&
              showElectrodes !== false && (
                <MenuSlider
                  label="Electrode size"
                  testId="viewer-slider-electrode-size"
                  min={DEFAULT_ELECTRODE_RADIUS}
                  max={80}
                  step={5}
                  value={electrodeRadius}
                  onChange={onElectrodeRadiusChange}
                />
              )}
            {onToggleSpin && (
              <MenuRow label="Spin" icon={<RiLoopRightLine className="size-4 shrink-0" />}>
                <ViewerSwitch
                  testId="viewer-toggle-spin"
                  checked={!!spin}
                  onChange={onToggleSpin}
                />
              </MenuRow>
            )}
            {onToggleScalebar && (
              <MenuRow label="Scale bar" icon={<RulerMeasure className="size-4 shrink-0" />}>
                <ViewerSwitch
                  testId="viewer-toggle-scale-bar"
                  checked={!!showScalebar}
                  onChange={onToggleScalebar}
                />
              </MenuRow>
            )}
            {onToggleZoomSlider && (
              <MenuRow label="Zoom slider" icon={<ZoomInArea className="size-4 shrink-0" />}>
                <ViewerSwitch
                  testId="viewer-toggle-zoom-slider"
                  checked={!!showZoomSlider}
                  onChange={onToggleZoomSlider}
                />
              </MenuRow>
            )}
          </MenuSection>
          <MenuSection label="Morphology locations" visible={hasLocations}>
            {onToggleMorphologyLocationLabels && (
              <MenuRow label="Location labels" icon={<TooltipIcon className="size-4 shrink-0" />}>
                <ViewerSwitch
                  testId="viewer-toggle-location-labels"
                  checked={!!showMorphologyLocationLabels}
                  onChange={onToggleMorphologyLocationLabels}
                />
              </MenuRow>
            )}
            {onMorphologyLocationSizeChange && morphologyLocationSize !== undefined && (
              <div
                data-testid="viewer-location-marker-size"
                className="flex w-full flex-col gap-1 rounded-lg px-2 py-1.5 text-sm text-neutral-700 hover:bg-neutral-100"
              >
                <span>Marker size</span>
                <SegmentedToggle
                  value={morphologyLocationSize}
                  onChange={onMorphologyLocationSizeChange}
                  options={[
                    { value: 'small', label: 'Small marker size', text: 'Small' },
                    { value: 'medium', label: 'Medium marker size', text: 'Medium' },
                    { value: 'large', label: 'Large marker size', text: 'Large' },
                  ]}
                />
              </div>
            )}
          </MenuSection>
          <MenuSection label="Appearance" visible>
            {onNeuronOpacityChange && neuronOpacity !== undefined && (
              <MenuSlider
                label="Neuron opacity"
                testId="viewer-slider-neuron-opacity"
                min={5}
                max={100}
                step={5}
                value={Math.round(neuronOpacity * 100)}
                format={(percent) => `${percent}%`}
                onChange={(percent) => onNeuronOpacityChange(percent / 100)}
              />
            )}
            {onSomaSizeScaleChange && somaSizeScale !== undefined && (
              <MenuSlider
                label="Soma size"
                testId="viewer-slider-soma-size"
                min={0.2}
                max={2}
                step={0.1}
                value={somaSizeScale}
                format={(scale) => `${scale.toFixed(1)}×`}
                onChange={onSomaSizeScaleChange}
              />
            )}
            {onSpikeAfterglowChange && spikeAfterglowInSeconds !== undefined && (
              <MenuSlider
                label={
                  <span title="Measured in real time, so a flash looks the same at any playback speed">
                    Spike afterglow
                  </span>
                }
                testId="viewer-slider-spike-afterglow"
                min={0.05}
                max={1}
                step={0.05}
                value={spikeAfterglowInSeconds}
                format={(seconds) => `${seconds.toFixed(2)} s`}
                onChange={onSpikeAfterglowChange}
              />
            )}
            {onToggleSpikeGlow && (
              <MenuRow
                label={
                  <span title="Spiking cells give off a soft light on a dark background, and a tint of their colour on a light one. Turn it off on a slow graphics card">
                    Spike glow
                  </span>
                }
                icon={<RiSunLine className="size-4 shrink-0" />}
              >
                <ViewerSwitch
                  testId="viewer-toggle-spike-glow"
                  checked={!!spikeGlow}
                  onChange={onToggleSpikeGlow}
                />
              </MenuRow>
            )}
            <MenuRow label="Background" icon={<SelectionBackground className="size-4 shrink-0" />}>
              <BackgroundToggle dark={backgroundDark} onChange={onBackgroundDarkChange} />
            </MenuRow>
          </MenuSection>
          {hasSavedConfig && (
            <MenuButton
              icon={<RiResetLeftLine className="size-4 shrink-0" />}
              label="Reset saved view"
              onClick={onResetConfig}
            />
          )}
        </>
      )}
    </ChromeMenu>
  );
}

/** A subtle label over a group of settings; the group is left out, label and all, when it has none. */
function MenuSection({
  label,
  visible,
  children,
}: {
  label: string;
  visible: boolean;
  children: ReactNode;
}) {
  if (!visible) return null;
  return (
    <section
      aria-label={label}
      data-testid={`viewer-menu-group-${label.toLowerCase().replace(/\s+/g, '-')}`}
    >
      <div className="px-2 pt-1.5 pb-0.5 text-xs text-neutral-500">{label}</div>
      {children}
    </section>
  );
}
function ElectrodesIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden>
      <title>Electrodes</title>
      <circle cx="4" cy="5" r="1.5" />
      <circle cx="8" cy="8" r="1.5" />
      <circle cx="12" cy="4" r="1.5" />
      <circle cx="6" cy="12" r="1.5" />
      <circle cx="11" cy="11" r="1.5" />
    </svg>
  );
}
