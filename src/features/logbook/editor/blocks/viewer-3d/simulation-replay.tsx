import { useQuery } from '@tanstack/react-query';
import { isNil, isNotNil } from 'es-toolkit';
import { useMemo, useState } from 'react';
import { match, P } from 'ts-pattern';

import { downloadAsset } from '@/api/entitycore/queries/assets';
import { getSimulation } from '@/api/entitycore/queries/simulation/campaign/simulation';
import { EntityTypeDict } from '@/api/entitycore/types';
import { AssetLabel } from '@/api/entitycore/types/shared/global';
import { listAllChildren } from '@/entity-configuration/domain/simulation/simulation-campaign';
import { ViewerFrame, ViewerMessage } from '@/features/logbook/editor/blocks/viewer-3d/frame';
import { useModelQuery } from '@/features/scan-config/components/atoms';
import { isSpikeFile } from '@/features/scan-config/components/file-viewer';
import { useSimulationResultFiles } from '@/features/scan-config/components/simulation-files';
import { ScanParameterPicker } from '@/features/scan-config/use-cases/simulations/scan-parameter-picker';
import { SpikeViewer } from '@/features/spike-viewer';
import { SimulationProvider } from '@/features/spike-viewer/simulation-context';
import { keyBuilderLogbook } from '@/ui/use-query-keys/logbook';

import type { ISimulation } from '@/api/entitycore/types/entities/simulation';
import type { ActivityStatus } from '@/api/entitycore/types/shared/activity';
import type { IReplayProps } from '@/features/logbook/types';
import type { SimulationRun } from '@/features/spike-viewer/time-window';
import type { WorkspaceContext } from '@/types/common';

// The card does not poll run statuses as the campaign's page does: the picker shows them neutral.
const NO_STATUS = new Map<string, ActivityStatus>();

/**
 * The spike replay of a simulation card, as the campaign's Results tab plays it: the platform's
 * own SpikeViewer, with the 3D player over the circuit and the raster.
 *
 * - A campaign lists its simulations once; the scan-parameter picker switches between them.
 * - Per simulation it reads only the SONATA config (for the run window) and the result's
 *   assets; the spike file itself is read by the viewer, only once the replay is open.
 */
export default function SimulationReplay({ type, entityId, project }: IReplayProps) {
  const simulations = useQuery({
    queryKey: keyBuilderLogbook.viewer3d(`replay-${type}`, entityId),
    queryFn: async (): Promise<ISimulation[]> =>
      type === EntityTypeDict.Simulation
        ? [await getSimulation({ id: entityId, context: project })]
        : listAllChildren({ id: entityId, context: project }),
  });
  return match(simulations)
    .with({ status: 'pending' }, () => <ViewerMessage text="Loading the simulations…" />)
    .with({ status: 'error' }, () => <ViewerMessage text="The simulations can't be read." />)
    .with({ status: 'success' }, ({ data }) =>
      data.length === 0 ? (
        <ViewerMessage text="This campaign has no simulations yet." />
      ) : (
        <Replay simulations={data} project={project} />
      )
    )
    .exhaustive();
}

function Replay({
  simulations,
  project,
}: {
  readonly simulations: readonly ISimulation[];
  readonly project: WorkspaceContext;
}) {
  const [pickedId, setPickedId] = useState<string | null>(null);
  const active = simulations.find(({ id }) => id === pickedId) ?? simulations[0];
  // Every simulation of a campaign runs on the same model.
  const { entity: model } = useModelQuery({ id: simulations[0]?.entity_id, context: project });
  const run = useRun(active, project);
  const [loading, files] = useSimulationResultFiles(active?.id ?? '', project, isNotNil(active));
  const spikeFiles = useMemo(() => files.filter(isSpikeFile), [files]);
  // While a newly picked simulation loads, the hook still returns the last one's files: show none.
  const report = loading
    ? undefined
    : (spikeFiles.find(({ asset }) => asset.label === AssetLabel.spike_report) ?? spikeFiles[0]);

  const picker =
    isNil(active) || simulations.length < 2 ? null : (
      <ScanParameterPicker
        simulations={[...simulations]}
        activeSimulationId={active.id}
        statusMap={NO_STATUS}
        onChange={(simulation) => setPickedId(simulation.id)}
      />
    );
  const body = match({ report, loading })
    .with({ report: P.nullish, loading: true }, () => <ViewerMessage text="Loading the results…" />)
    .with({ report: P.nullish }, () => (
      <ViewerMessage text="This simulation has no spike report." />
    ))
    .with({ report: P.nonNullable }, ({ report: file }) => (
      <ViewerFrame className="h-[720px] bg-neutral-1">
        <SimulationProvider model={model} run={run} spikeFiles={spikeFiles}>
          <SpikeViewer
            key={`${file.entity.id}-${file.asset.id}`}
            entityId={file.entity.id}
            entityType={file.entity.type}
            asset={file.asset}
            ctx={project}
          />
        </SimulationProvider>
      </ViewerFrame>
    ))
    .exhaustive();
  return (
    <>
      {isNil(picker) ? null : (
        <div className="flex items-center gap-2 border-t border-block-border px-4 py-2">
          {picker}
        </div>
      )}
      {body}
    </>
  );
}

/** The run window of a simulation, from its SONATA config; undefined while it loads or lacks one. */
function useRun(
  simulation: ISimulation | undefined,
  project: WorkspaceContext
): SimulationRun | undefined {
  const asset = simulation?.assets?.find(
    ({ label }) => label === AssetLabel.sonata_simulation_config
  );
  const config = useQuery({
    queryKey: keyBuilderLogbook.viewer3d('simulation-config', `${simulation?.id}:${asset?.id}`),
    queryFn: async () => {
      const answer = await downloadAsset({
        ctx: project,
        entityType: EntityTypeDict.Simulation,
        entityId: simulation?.id ?? '',
        id: asset?.id ?? '',
        asRawResponse: true,
      });
      return (await answer.json()) as { run?: SimulationRun };
    },
    enabled: isNotNil(simulation) && isNotNil(asset),
    // A finished simulation's config never changes.
    staleTime: Number.POSITIVE_INFINITY,
  });
  return config.data?.run;
}
