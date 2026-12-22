import {
  RiCameraLine,
  RiCheckboxBlankCircleLine,
  RiContrast2Line,
  RiEqualizerLine,
  RiGridLine,
  RiMapPinLine,
  RiNodeTree,
  RiRefreshLine,
  RiRouteLine,
  RiZoomInLine,
} from '@remixicon/react';

import {
  ChromeMenu,
  MenuButton,
  SegmentedToggle,
} from '@/features/scan-config/components/color-by/chrome-menu';
import { Heading, ICON } from '@/features/viewer-3d/chrome/menu-rows';
import { ViewRows } from '@/features/viewer-3d/chrome/view-rows';

import { HELP } from '../help-text';
import { MorphologyMode } from '../helpers';
import { HelpRow, SliderRow, ToggleRow } from './menu-rows';

import type { TMorphologyMode, TUpdateViewSettings, TViewSettings } from '../types';

/** The circuit viewer's settings popover, with what the 3D view of a morphology with spines can change. */
export function ViewSettingsMenu({
  settings,
  update,
  onCapture,
}: {
  settings: TViewSettings;
  update: TUpdateViewSettings;
  onCapture(): void;
}) {
  return (
    <ChromeMenu
      label="Viewer settings"
      testId="spiny-view-settings"
      icon={<RiEqualizerLine className={ICON} />}
      contentClassName="w-72 max-h-[min(36rem,calc(100vh-6rem))] overflow-y-auto"
    >
      {(close) => (
        <>
          <Heading>Morphology</Heading>
          <HelpRow
            title="Neurites"
            topic="morphology"
            icon={<RiNodeTree className={ICON} />}
            className="flex-wrap"
          >
            <SegmentedToggle<TMorphologyMode>
              value={settings.morphology}
              onChange={(morphology) => update({ morphology })}
              options={[
                { value: MorphologyMode.Tube, label: 'Tubes', text: 'Tube' },
                { value: MorphologyMode.Line, label: 'Centre lines', text: 'Line' },
                { value: MorphologyMode.Off, label: 'No neurites', text: 'Off' },
              ]}
            />
          </HelpRow>
          <ToggleRow
            title="Section centre line"
            topic="section-line"
            icon={<RiRouteLine className={ICON} />}
            checked={settings.sectionLine}
            onChange={(sectionLine) => update({ sectionLine })}
          />
          <SliderRow
            title="EM mesh opacity"
            topic="mesh-opacity"
            min={0.05}
            max={1}
            step={0.05}
            value={settings.meshOpacity}
            onChange={(meshOpacity) => update({ meshOpacity })}
            format={(v) => `${Math.round(v * 100)}%`}
          />

          <Heading>Spines</Heading>
          <ToggleRow
            title="As wireframe"
            topic="wireframe"
            icon={<RiGridLine className={ICON} />}
            checked={settings.wireframe}
            onChange={(wireframe) => update({ wireframe })}
          />
          <ToggleRow
            title="Full detail when zoomed in"
            topic="full-detail"
            icon={<RiZoomInLine className={ICON} />}
            checked={settings.fullDetail}
            onChange={(fullDetail) => update({ fullDetail })}
          />
          <ToggleRow
            title="Centre positions"
            topic="centre-dots"
            icon={<RiCheckboxBlankCircleLine className={ICON} />}
            checked={settings.centreDots}
            onChange={(centreDots) => update({ centreDots })}
          />
          <ToggleRow
            title="Surface positions"
            topic="surface-dots"
            icon={<RiMapPinLine className={ICON} />}
            checked={settings.surfaceDots}
            onChange={(surfaceDots) => update({ surfaceDots })}
          />
          <ToggleRow
            title="Turn a spine in focus"
            topic="spine-spin"
            icon={<RiRefreshLine className={ICON} />}
            checked={settings.spineSpin}
            onChange={(spineSpin) => update({ spineSpin })}
          />

          <Heading>View</Heading>
          <ToggleRow
            title="Ambient occlusion"
            topic="ao"
            icon={<RiContrast2Line className={ICON} />}
            checked={settings.ao}
            onChange={(ao) => update({ ao })}
          />
          <ViewRows settings={settings} update={update} help={HELP} />
          <MenuButton
            icon={<RiCameraLine className={ICON} />}
            label="Capture image"
            testId="spiny-view-capture"
            onClick={() => {
              close();
              onCapture();
            }}
          />
        </>
      )}
    </ChromeMenu>
  );
}
