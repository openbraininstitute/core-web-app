import { isNil } from 'es-toolkit/compat';
import { notFound } from 'next/navigation';
import { match, P } from 'ts-pattern';

import { downloadAsset } from '@/api/entitycore/queries/assets';
import { getSingleNeuronSynaptome } from '@/api/entitycore/queries/model/single-neuron-synaptome';
import { getAsset } from '@/api/entitycore/selectors/assets';
import { EntityTypeDict } from '@/api/entitycore/types/entity-type';
import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { AssetLabel } from '@/api/entitycore/types/shared/global';
import { tryCatch } from '@/api/utils';
import SimulationConfigurationTab from '@/components/simulate/SimulationDetails/configuration-tab';
import {
  allCircuitTypes,
  applyEntityExpansions,
  getEntityByExtendedType,
} from '@/entity-configuration/domain/helpers';
import { SingleNeuronSynaptome as singleNeuronSynaptomeEntity } from '@/entity-configuration/domain/model/single-neuron-synaptome';
import { resolveGeneratingWorkflow } from '@/entity-configuration/domain/resolve-generating-workflow';
import {
  singleNeuronSimulationApiQueryExpand,
  singleNeuronSynaptomeSimulationApiQueryExpand,
} from '@/entity-configuration/domain/simulation';
import SynaptomeConfig from '@/features/entities/single-neuron-synaptome/detail-view/configuration';
import SynapseGroupList from '@/features/entities/single-neuron-synaptome/detail-view/elements/list-synapses-configuration';
import { ScanConfigConfigSearchParam } from '@/features/scan-config/helpers';
import { WorkflowConfigView } from '@/features/scan-config/view/workflow-config-view';
import { EmptyInline } from '@/ui/molecules/feedback-card';
import { JsonView } from '@/ui/segments/detail-view/json-view';
import { detailViewVariantFromGroup } from '@/ui/segments/detail-view/variant-styles';
import { WorkflowLinks } from '@/ui/segments/detail-view/workflow-links';
import {
  buildWorkflowActivityConfigurationHref,
  buildWorkflowActivityResultsHref,
} from '@/ui/segments/workflows/elements/workflow-activity-actions';

import type {
  IMEModel,
  ISingleNeuronSimulation,
  ISingleNeuronSynaptomeSimulation,
} from '@/api/entitycore/types';
import type {
  ISingleNeuronSynaptome,
  TSingleNeuronSynaptomeConfiguration,
} from '@/api/entitycore/types/entities/single-neuron-synaptome';
import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { TRetrieveEntityOutput } from '@/entity-configuration/domain/requests';
import type { AwaitedType, WorkspaceContext } from '@/types/common';
import type { SimulationPayload } from '@/types/small-scale-simulator/single-neuron';
import type { Json } from '@/ui/segments/detail-view/json-view';
import type { Prettify } from '@/utils/type';

/** Models whose Configuration tab shows the task config of the workflow that generated them. */
const workflowConfigTypes: TExtendedEntitiesTypeDict[] = [
  ExtendedEntitiesTypeDict.Emodel,
  ExtendedEntitiesTypeDict.Memodel,
  ExtendedEntitiesTypeDict.IonChannelModel,
  ExtendedEntitiesTypeDict.EFeatureExtractionResult,
  ExtendedEntitiesTypeDict.SynthesizedCellMorphology,
  ...allCircuitTypes,
];

type ExpandType = Prettify<{
  memodel: IMEModel;
  config: {
    synapses: Array<TSingleNeuronSynaptomeConfiguration>;
  } | null;
}>;

export async function loadExpandedSingleNeuronSynaptome({
  id,
  virtualLabId,
  projectId,
}: WorkspaceContext & {
  id: string;
}) {
  const { data: source, error } = await tryCatch(
    getSingleNeuronSynaptome({ id, context: { virtualLabId, projectId } })
  );

  if (error) {
    throw new Error('Failed to load single neuron synaptome entity details');
  }

  let data = {} as ExpandType | null;
  let error1 = null;
  if (singleNeuronSynaptomeEntity.api.expand) {
    ({ data, error: error1 } = await tryCatch(
      applyEntityExpansions<ISingleNeuronSynaptome, ExpandType>(
        singleNeuronSynaptomeEntity,
        source,
        {
          virtualLabId,
          projectId,
        }
      )
    ));
  }

  if (error1 || isNil(data)) {
    throw new Error('Failed to load single neuron synaptome relative data');
  }
  return {
    source,
    ...data,
  };
}

export default async function Configuration({
  entity,
  extendedType,
  context,
}: {
  entity: TRetrieveEntityOutput;
  extendedType: TExtendedEntitiesTypeDict;
  context: WorkspaceContext;
}) {
  const entityType = getEntityByExtendedType({ type: extendedType });
  if (!entityType) notFound();

  const fieldVariant = detailViewVariantFromGroup(entityType.group);

  if (workflowConfigTypes.includes(extendedType)) {
    const title = entityType.title.toLowerCase();
    const { data: workflow, error: workflowError } = await tryCatch(
      resolveGeneratingWorkflow(entity.id, context.virtualLabId, context.projectId)
    );
    if (workflowError || !workflow) {
      return (
        <div className="flex h-full w-full items-center justify-center">
          {workflowError ? (
            `Couldn't load the configuration of this ${title}.`
          ) : (
            <EmptyInline
              message={`No configuration found for this ${title}`}
              variant={fieldVariant}
            />
          )}
        </div>
      );
    }

    const linkOptions = {
      activity: workflow.workflowActivity,
      listEntityType: workflow.workflow.targetType,
      workspace: context,
      row: workflow.campaign,
    };
    // the download redirects to S3, which serves it as binary/octet-stream, so parse it here
    const { data: config, error: configError } = await tryCatch<Record<string, Json> | null>(
      async () => {
        const asset = getAsset({
          assets: workflow.coordinateConfig.assets,
          label: AssetLabel.task_config,
        }).getOneOrNull();
        if (!asset) return null;
        const response = await downloadAsset({
          ctx: context,
          entityType: EntityTypeDict.TaskConfig,
          entityId: workflow.coordinateConfig.id,
          id: asset.id,
          asRawResponse: true,
        });
        return (await response.json()) as Record<string, Json>;
      }
    );
    const { scanConfig } = workflow.workflow;

    return (
      <div className="w-full">
        <WorkflowLinks
          configHref={buildWorkflowActivityConfigurationHref(linkOptions)}
          outputHref={buildWorkflowActivityResultsHref({
            ...linkOptions,
            query: { [ScanConfigConfigSearchParam]: workflow.coordinateConfig.id },
          })}
          variant={fieldVariant}
        />
        {match({ config, scanConfig })
          .with(
            { config: P.nonNullable, scanConfig: P.nonNullable },
            ({ config: loaded, scanConfig: registered }) => (
              <WorkflowConfigView
                scanConfig={{
                  configureBinding: registered.configureBinding,
                  schemaName: registered.schemaName,
                  targetType: workflow.workflow.targetType,
                }}
                activity={registered.definition.activity}
                config={loaded}
                campaignId={workflow.campaign.id}
                singleScanId={workflow.coordinateConfig.id}
                virtualLabId={context.virtualLabId}
                projectId={context.projectId}
                variant={fieldVariant}
              />
            )
          )
          .with({ config: P.nonNullable }, ({ config: loaded }) => (
            <JsonView value={loaded} variant={fieldVariant} />
          ))
          .otherwise(() => (
            <div className="flex items-center justify-center py-20">
              {configError
                ? `Couldn't load the configuration file of this ${title}.`
                : `The configuration file of this ${title} is missing.`}
            </div>
          ))}
      </div>
    );
  }

  if (extendedType === ExtendedEntitiesTypeDict.SingleNeuronSynaptome) {
    let data: AwaitedType<ReturnType<typeof loadExpandedSingleNeuronSynaptome>>;
    try {
      data = await loadExpandedSingleNeuronSynaptome({
        virtualLabId: context.virtualLabId,
        projectId: context.projectId,
        id: entity.id,
      });
    } catch {
      notFound();
    }

    return (
      <div className="flex w-full flex-col gap-4">
        <SynaptomeConfig
          memodel={data.memodel}
          virtualLabId={context.virtualLabId}
          projectId={context.projectId}
          variant={fieldVariant}
        />

        <div className="mt-10">
          <SynapseGroupList config={data.config} variant={fieldVariant} />
        </div>
      </div>
    );
  }

  if (extendedType === ExtendedEntitiesTypeDict.SingleNeuronSimulation) {
    let config: AwaitedType<ReturnType<typeof singleNeuronSimulationApiQueryExpand.config>>;
    try {
      config = await singleNeuronSimulationApiQueryExpand.config(
        entity as ISingleNeuronSimulation,
        context
      );
    } catch {
      notFound();
    }

    return (
      <SimulationConfigurationTab
        type="single-neuron-simulation"
        simulation={config as SimulationPayload}
      />
    );
  }

  if (extendedType === ExtendedEntitiesTypeDict.SingleNeuronSynaptomeSimulation) {
    let config: AwaitedType<
      ReturnType<typeof singleNeuronSynaptomeSimulationApiQueryExpand.config>
    >;
    try {
      config = await singleNeuronSynaptomeSimulationApiQueryExpand.config(
        entity as ISingleNeuronSynaptomeSimulation,
        context
      );
    } catch {
      notFound();
    }

    return (
      <SimulationConfigurationTab
        type="synaptome-simulation"
        simulation={config as SimulationPayload}
      />
    );
  }

  notFound();
}
