'use client';

import { RiFocusMode } from '@remixicon/react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { match, P } from 'ts-pattern';

import { STAND_IN_TRIANGLES } from '@/features/entities/em-cell-mesh/viewer/engine/stand-in';
import { surfaceColor } from '@/features/entities/em-cell-mesh/viewer/mesh-color';
import { GpuContext, useEmMesh } from '@/features/entities/em-cell-mesh/viewer/use-em-mesh';
import { ChromeButton } from '@/features/scan-config/components/color-by/chrome-button';
import { viewerTheme } from '@/features/scan-config/components/color-by/contrast';
import { downloadCircuitImage } from '@/features/scan-config/components/shared/3d-viewer';
import { megabytes, StatusAlert, StatusPill } from '@/features/viewer-3d/chrome/status';
import { ViewerChrome } from '@/features/viewer-3d/chrome/viewer-chrome';
import { useWheelHint } from '@/features/viewer-3d/viewer-frame';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { FullscreenPortalScope } from '@/utils/fullscreen';

import { clickOutcome } from '../engine/paint';
import { SpinyMorphologyViewer } from '../engine/spiny-viewer';
import { ClickKind, closesSpine, DotKind, LoadState } from '../helpers';
import { useInputMesh } from '../hooks';
import { useSpinyViewLoad } from '../use-spiny-view';
import { SpinyKey } from './spiny-key';
import { ViewSettingsMenu } from './view-settings-menu';

import type { EmMeshLoad } from '@/features/entities/em-cell-mesh/viewer/use-em-mesh';
import type { ViewerTheme } from '@/features/scan-config/components/color-by/contrast';
import type { THit, TSelection, TSpinyViewProps, TViewLoad, TViewSettings } from '../types';

const NO_MESH = { entityId: '', asset: { id: '', size: 0 }, ctx: null };

/** The load under way, or what could not be loaded: the spines, the tube, or the EM mesh, which never blocks the rest. */
function ViewStatus({
  load,
  mesh,
  meshMissing,
  theme,
}: {
  load: TViewLoad;
  mesh: EmMeshLoad | null;
  meshMissing: boolean;
  theme: ViewerTheme;
}) {
  return match({ load, mesh })
    .with({ mesh: { context: P.union(GpuContext.Lost, GpuContext.Gone) } }, () => (
      <StatusPill text="The graphics were reset, restoring…" kind="busy" theme={theme} />
    ))
    .with({ load: { view: LoadState.Failed } }, () => (
      <StatusAlert
        title="The spines could not be loaded"
        message="The arbors and the statistics are still there. Try again later."
        theme={theme}
      />
    ))
    .with({ load: { view: LoadState.Loading } }, () => (
      <StatusPill text="Loading the spines…" kind="busy" theme={theme} />
    ))
    .with({ load: { tube: LoadState.Loading } }, () => (
      <StatusPill text="Building the neurites…" kind="busy" theme={theme} />
    ))
    .with({ load: { tube: LoadState.Failed } }, () => (
      <StatusPill text="The neurites are drawn as lines" kind="warning" theme={theme} />
    ))
    .when(
      () => meshMissing,
      () => <StatusPill text="No EM mesh to show" kind="info" theme={theme} />
    )
    .with({ mesh: P.nonNullable }, ({ mesh: m }) =>
      match(m)
        .when(
          (x) => x.error != null || x.refused != null,
          () => <StatusPill text="The EM mesh could not be shown" kind="warning" theme={theme} />
        )
        .when(
          (x) => !x.fullReady && x.meshes.standIn === null,
          (x) => {
            const downloading = x.total > 0 && x.received < x.total;
            return (
              <StatusPill
                text={downloading ? 'Downloading the EM mesh' : 'Loading the EM mesh…'}
                detail={
                  downloading ? `${megabytes(x.received)} / ${megabytes(x.total)} MB` : undefined
                }
                kind="busy"
                theme={theme}
              />
            );
          }
        )
        .otherwise(() => null)
    )
    .otherwise(() => null);
}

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
  onSelect,
  colourBy,
  onColourBy,
  colours,
  settings,
  update,
  visibility,
  onVisibility,
  spineSpin,
  onSpineSpin,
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
  useEffect(() => viewer?.setSpineSpin(spineSpin), [viewer, spineSpin]);
  useEffect(() => viewer?.onSpineSpin(onSpineSpin), [viewer, onSpineSpin]);
  useEffect(() => viewer?.setSelection(selection), [viewer, selection]);

  // A spine, or what is selected outside the view, flies the camera to it; a section clicked here or a spine closed does not.
  const clicked = useRef<TSelection | null>(null);
  const last = useRef<{ viewer: SpinyMorphologyViewer; selection: TSelection } | null>(null);
  useEffect(() => {
    if (!viewer) return;
    const before = last.current?.viewer === viewer ? last.current.selection : null;
    last.current = { viewer, selection };
    const stays =
      before !== null && (clicked.current === selection || closesSpine(before, selection));
    if (!stays) viewer.frameSelection(selection);
  }, [viewer, selection]);

  const onViewClick = useEffectEvent((hit: THit | null) => {
    if (!viewer) return;
    const { rows, spineRow } = morphology.analysis;
    match(clickOutcome(hit, selection, rows.arbor, spineRow))
      .with({ kind: ClickKind.Select }, ({ selection: next }) => {
        clicked.current = next;
        onSelect(next);
      })
      .with({ kind: ClickKind.Focus }, ({ selection: next }) =>
        next.spine === selection.spine ? viewer.focusSpine(next.spine) : onSelect(next)
      )
      .with({ kind: ClickKind.None }, () => {})
      .exhaustive();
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
