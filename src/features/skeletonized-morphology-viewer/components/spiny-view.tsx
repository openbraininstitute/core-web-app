'use client';

import { RiFocusMode } from '@remixicon/react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';

import { STAND_IN_TRIANGLES } from '@/features/entities/em-cell-mesh/viewer/engine/stand-in';
import { surfaceColor } from '@/features/entities/em-cell-mesh/viewer/mesh-color';
import { useEmMesh, useGpuContext } from '@/features/entities/em-cell-mesh/viewer/use-em-mesh';
import { ChromeButton } from '@/features/scan-config/components/color-by/chrome-button';
import { viewerTheme } from '@/features/scan-config/components/color-by/contrast';
import { downloadCircuitImage } from '@/features/scan-config/components/shared/3d-viewer';
import { ViewerChrome } from '@/features/viewer-3d/chrome/viewer-chrome';
import { useWheelHint } from '@/features/viewer-3d/viewer-frame';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { FullscreenPortalScope } from '@/utils/fullscreen';

import { clickOutcome } from '../engine/paint';
import { SpinyMorphologyViewer } from '../engine/spiny-viewer';
import { CameraMove, DotKind } from '../helpers';
import { useInputMesh } from '../hooks';
import { useSpinyViewLoad } from '../use-spiny-view';
import { SpinyKey } from './spiny-key';
import { ViewSettingsMenu } from './view-settings-menu';
import { ViewStatus } from './view-status';

import type { THit, TSpinyViewProps, TViewSettings } from '../types';

const NO_MESH = { entityId: '', asset: { id: '', size: 0 }, ctx: null };

/** Apply the settings to the viewer, each as it changes. */
function useSettingsSync(viewer: SpinyMorphologyViewer | null, settings: TViewSettings) {
  const { dark, meshColor, meshShown, meshOpacity } = settings;
  useEffect(() => viewer?.setDark(dark), [viewer, dark]);
  useEffect(() => viewer?.setSpin(settings.spin), [viewer, settings.spin]);
  useEffect(() => viewer?.setOcclusion(settings.ao), [viewer, settings.ao]);
  useEffect(() => viewer?.setMorphologyMode(settings.morphology), [viewer, settings.morphology]);
  useEffect(() => viewer?.setSomaShown(settings.somaShown), [viewer, settings.somaShown]);
  useEffect(() => viewer?.setSpinesShown(settings.spinesShown), [viewer, settings.spinesShown]);
  useEffect(() => viewer?.setWireframe(settings.wireframe), [viewer, settings.wireframe]);
  useEffect(() => viewer?.setFullDetail(settings.fullDetail), [viewer, settings.fullDetail]);
  useEffect(() => viewer?.setSpineSpin(settings.spineSpin), [viewer, settings.spineSpin]);
  useEffect(() => viewer?.setSectionLine(settings.sectionLine), [viewer, settings.sectionLine]);
  useEffect(
    () => viewer?.setDots(DotKind.Centre, settings.centreDots),
    [viewer, settings.centreDots]
  );
  useEffect(
    () => viewer?.setDots(DotKind.Surface, settings.surfaceDots),
    [viewer, settings.surfaceDots]
  );
  useEffect(
    () =>
      viewer?.setShell({
        shown: meshShown,
        opacity: meshOpacity,
        color: surfaceColor(meshColor)[dark ? 'dark' : 'light'],
      }),
    [viewer, meshShown, meshOpacity, meshColor, dark]
  );
}

/** The 3D view of a morphology with spines inside its EM mesh, selected as the arbor list is. */
function SpinyView({
  morphologyId,
  morphology,
  pack,
  meshId,
  selection,
  camera,
  onSelect,
  colourBy,
  onColourBy,
  colours,
  settings,
  update,
  visibility,
  onVisibility,
}: TSpinyViewProps) {
  const ctx = useWorkspace();
  const hostRef = useRef<HTMLDivElement | null>(null);
  /** What the fullscreen button blows up. */
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const [viewer, setViewer] = useState<SpinyMorphologyViewer | null>(null);
  /** Made again after a lost context: what went up to the GPU is not kept to upload again. */
  const [generation, setGeneration] = useState(0);
  const theme = viewerTheme(settings.dark);
  const load = useSpinyViewLoad(viewer, morphologyId, morphology, pack);
  const input = useInputMesh(meshId);
  const source = input.mesh ? { entityId: input.mesh.id, asset: input.mesh.asset, ctx } : NO_MESH;
  const mesh = useEmMesh(input.mesh ? viewer : null, source, STAND_IN_TRIANGLES, true);
  const context = useGpuContext(viewer);
  const wheelHint = useWheelHint(viewer);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new generation makes a new viewer
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const created = new SpinyMorphologyViewer(host);
    setViewer(created);
    const off = created.onContextChange((lost) => {
      if (!lost) setGeneration((n) => n + 1);
    });
    return () => {
      off();
      setViewer(null);
      created.dispose();
    };
  }, [generation]);

  useSettingsSync(viewer, settings);
  useEffect(() => viewer?.setColourBy(colourBy), [viewer, colourBy]);
  useEffect(() => viewer?.setPalette(colours.palette), [viewer, colours.palette]);
  useEffect(() => viewer?.setVisibility(visibility), [viewer, visibility]);
  useEffect(() => viewer?.setSelection(selection), [viewer, selection]);

  const framedBy = useRef<SpinyMorphologyViewer | null>(null);
  useEffect(() => {
    if (!viewer) return;
    const fresh = framedBy.current !== viewer;
    framedBy.current = viewer;
    if (fresh || camera === CameraMove.Fly) viewer.frameSelection(selection);
  }, [viewer, selection, camera]);

  const onViewClick = useEffectEvent((hit: THit | null) => {
    const { rows, spineRow } = morphology.analysis;
    const next = clickOutcome(hit, selection, rows.arbor, spineRow);
    if (next) onSelect(next, next.spine === null ? CameraMove.Stay : CameraMove.Fly);
  });
  useEffect(() => viewer?.onClick((hit) => onViewClick(hit)), [viewer]);

  const capture = () => {
    if (!viewer) return;
    const [, bottom] = viewer.backgroundStops();
    downloadCircuitImage(viewer.capture(), morphology.index.neuron || morphologyId, bottom);
  };

  return (
    <div
      className="relative h-full min-h-0 w-full overflow-hidden"
      ref={setRoot}
      data-testid="spiny-3d-view"
    >
      <FullscreenPortalScope root={root}>
        <div className="absolute inset-0" ref={hostRef} />
        {viewer && (
          <ViewerChrome
            viewer={viewer}
            root={root}
            theme={theme}
            settings={{ scalebar: settings.scalebar, projection: 'orthographic' }}
            wheelHint={wheelHint}
            menus={<ViewSettingsMenu settings={settings} update={update} onCapture={capture} />}
            belowRecentre={
              <ChromeButton
                label="Fit the selection in view"
                testId="spiny-frame-selection"
                onClick={() => viewer.frameSelection(selection)}
              >
                <RiFocusMode className="size-4" />
              </ChromeButton>
            }
          >
            <SpinyKey
              morphology={morphology}
              colourBy={colourBy}
              onColourBy={onColourBy}
              colours={colours}
              visibility={visibility}
              onVisibility={onVisibility}
              settings={settings}
              update={update}
              meshAvailable={input.mesh !== null}
              theme={theme}
            />
            <ViewStatus
              context={context}
              load={load}
              mesh={input.mesh ? mesh : null}
              meshMissing={input.missing}
              theme={theme}
            />
          </ViewerChrome>
        )}
      </FullscreenPortalScope>
    </div>
  );
}

export default SpinyView;
