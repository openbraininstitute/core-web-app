import { match, P } from 'ts-pattern';

import { GpuContext } from '@/features/entities/em-cell-mesh/viewer/use-em-mesh';
import {
  megabytes,
  StatusAction,
  StatusAlert,
  StatusPill,
} from '@/features/viewer-3d/chrome/status';

import { LoadState } from '../helpers';

import type { EmMeshLoad, TGpuContext } from '@/features/entities/em-cell-mesh/viewer/use-em-mesh';
import type { ViewerTheme } from '@/features/scan-config/components/color-by/contrast';
import type { TViewLoad } from '../types';

/** The load under way, or what could not be loaded: the spines, the tube, or the EM mesh, which never blocks the rest. */
export function ViewStatus({
  context,
  load,
  mesh,
  meshMissing,
  theme,
}: {
  context: TGpuContext;
  load: TViewLoad;
  mesh: EmMeshLoad | null;
  meshMissing: boolean;
  theme: ViewerTheme;
}) {
  return match({ context, load, mesh })
    .with({ context: GpuContext.Gone }, () => (
      <StatusAlert
        title="The graphics were reset"
        message="The browser has not given them back. Reload the page to see the 3D view again."
        theme={theme}
      >
        <StatusAction onClick={() => window.location.reload()}>Reload the page</StatusAction>
      </StatusAlert>
    ))
    .with({ context: GpuContext.Lost }, () => (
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
        .with({ refused: { kind: 'over-budget' } }, ({ loadAnyway }) => (
          <StatusPill text="The EM mesh may not fit in memory" kind="warning" theme={theme}>
            <StatusAction onClick={loadAnyway}>Load anyway</StatusAction>
          </StatusPill>
        ))
        .with({ error: P.nonNullable, meshes: { standIn: P.nonNullable } }, () => (
          <StatusPill text="The full EM mesh could not be loaded" kind="warning" theme={theme} />
        ))
        .with({ error: P.nonNullable }, { refused: P.nonNullable }, () => (
          <StatusPill text="The EM mesh could not be shown" kind="warning" theme={theme} />
        ))
        .with({ stopped: P.nonNullable }, ({ loadAgain }) => (
          <StatusPill text="The EM mesh may not fit in memory" kind="warning" theme={theme}>
            <StatusAction onClick={loadAgain}>Load anyway</StatusAction>
          </StatusPill>
        ))
        .with({ fullDropped: true }, ({ loadAgain }) => (
          <StatusPill text="Full EM mesh not loaded" kind="warning" theme={theme}>
            <StatusAction onClick={loadAgain}>Load it</StatusAction>
          </StatusPill>
        ))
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
