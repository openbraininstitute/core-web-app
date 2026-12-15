import { WorkflowType } from '@/api/entitycore/types/entities/workflow-run';
import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { WorkflowActivityDictValue } from '@/constants';

import { ActivityRegistry } from './activities';
import { getWorkflowListingLabels } from './helpers';

import type { TWorkflowType } from '@/api/entitycore/types/entities/workflow-run';
import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { TActivityValue } from './types';

/** The workflow of the web app (Category and Type) each listed workflow type belongs to. */
export type TWorkflowRunTarget = {
  activity: TActivityValue;
  targetType: TExtendedEntitiesTypeDict;
};

const Activity = WorkflowActivityDictValue;

export const WorkflowRunTargets: Record<TWorkflowType, TWorkflowRunTarget> = {
  [WorkflowType.IonChannelModelingCampaign]: {
    activity: Activity.build,
    targetType: ExtendedEntitiesTypeDict.IonChannelBuildCampaign,
  },
  [WorkflowType.MEModelBuildCampaign]: {
    activity: Activity.build,
    targetType: ExtendedEntitiesTypeDict.MEModelBuildCampaign,
  },
  [WorkflowType.CircuitSingleBuildCampaign]: {
    activity: Activity.build,
    targetType: ExtendedEntitiesTypeDict.BuildSynaptomeCampaign,
  },
  [WorkflowType.EmSynapseMappingCampaign]: {
    activity: Activity.build,
    targetType: ExtendedEntitiesTypeDict.EmSynapseMappingCampaign,
  },
  [WorkflowType.ExtracellularRecordingWeightsCalculationCampaign]: {
    activity: Activity.build,
    targetType: ExtendedEntitiesTypeDict.ExtracellularRecordingArrayCampaign,
  },
  [WorkflowType.CircuitSynapticPhysiologyAssignmentCampaign]: {
    activity: Activity.build,
    targetType: ExtendedEntitiesTypeDict.CircuitSynapticPhysiologyCampaign,
  },
  [WorkflowType.SimulationCampaignIonChannelModel]: {
    activity: Activity.simulate,
    targetType: ExtendedEntitiesTypeDict.IonChannelModelSimulation,
  },
  [WorkflowType.SimulationCampaignMEModel]: {
    activity: Activity.simulate,
    targetType: ExtendedEntitiesTypeDict.MemodelCircuitSimulation,
  },
  [WorkflowType.SimulationCampaignCircuitSingle]: {
    activity: Activity.simulate,
    targetType: ExtendedEntitiesTypeDict.SingleNeuronCircuitSimulation,
  },
  [WorkflowType.SimulationCampaignCircuitPair]: {
    activity: Activity.simulate,
    targetType: ExtendedEntitiesTypeDict.PairedNeuronCircuitSimulation,
  },
  [WorkflowType.SimulationCampaignCircuitSmall]: {
    activity: Activity.simulate,
    targetType: ExtendedEntitiesTypeDict.SmallMicrocircuitSimulation,
  },
  [WorkflowType.SimulationCampaignCircuitMicrocircuit]: {
    activity: Activity.simulate,
    targetType: ExtendedEntitiesTypeDict.MicrocircuitSimulation,
  },
  [WorkflowType.SimulationCampaignCircuitRegion]: {
    activity: Activity.simulate,
    targetType: ExtendedEntitiesTypeDict.RegionCircuitSimulation,
  },
  [WorkflowType.SimulationCampaignCircuitWholeBrain]: {
    activity: Activity.simulate,
    targetType: ExtendedEntitiesTypeDict.WholeBrainCircuitSimulation,
  },
  [WorkflowType.CircuitExtractionCampaign]: {
    activity: Activity.extract,
    targetType: ExtendedEntitiesTypeDict.CircuitExtractionCampaign,
  },
  [WorkflowType.EFeatureExtractionCampaign]: {
    activity: Activity.extract,
    targetType: ExtendedEntitiesTypeDict.EFeatureExtractionCampaign,
  },
  [WorkflowType.CircuitSimplificationCampaign]: {
    activity: Activity.process,
    targetType: ExtendedEntitiesTypeDict.CircuitSimplificationCampaign,
  },
  [WorkflowType.SkeletonizationCampaign]: {
    activity: Activity.process,
    targetType: ExtendedEntitiesTypeDict.SkeletonizationCampaign,
  },
  [WorkflowType.EModelOptimizationCampaign]: {
    activity: Activity.optimize,
    targetType: ExtendedEntitiesTypeDict.EModelOptimizationCampaign,
  },
  [WorkflowType.OptimizedEModelAnalysisValidationCampaign]: {
    activity: Activity.validate,
    targetType: ExtendedEntitiesTypeDict.EModelValidationCampaign,
  },
};

const ALL_WORKFLOW_TYPES = Object.keys(WorkflowRunTargets) as TWorkflowType[];

/** The Category and Type of a row; `null` for a type the web app doesn't know yet. */
export function getWorkflowRunTarget(
  workflowType: string | null | undefined
): TWorkflowRunTarget | null {
  if (!workflowType) return null;
  return (
    (WorkflowRunTargets as Record<string, TWorkflowRunTarget | undefined>)[workflowType] ?? null
  );
}

/** The workflow type listing one Type of the web app, or `null` when it isn't listed. */
export function getWorkflowType(target: TWorkflowRunTarget): TWorkflowType | null {
  return (
    ALL_WORKFLOW_TYPES.find((workflowType) => {
      const each = WorkflowRunTargets[workflowType];
      return each.activity === target.activity && each.targetType === target.targetType;
    }) ?? null
  );
}

/** The workflow types of one Category. */
export function getWorkflowTypesOfActivity(activity: TActivityValue): TWorkflowType[] {
  return ALL_WORKFLOW_TYPES.filter(
    (workflowType) => WorkflowRunTargets[workflowType].activity === activity
  );
}

/** A workflow type as the Type filter lists it, distinct across categories: `Build · Single neuron`. */
export function getWorkflowTypeLabel(workflowType: string): string {
  const target = getWorkflowRunTarget(workflowType);
  if (!target) return workflowType;
  const { category, type } = getWorkflowListingLabels({
    activity: target.activity,
    targetType: target.targetType,
  });
  return `${category} · ${type}`;
}

/** Orders the workflow types as the pickers do: by Category, then by workflow within it. */
export function getWorkflowTypeSortKey(workflowType: string): string {
  const target = getWorkflowRunTarget(workflowType);
  if (!target) return `~${workflowType}`;
  const activity = ActivityRegistry[target.activity];
  const workflows = activity.browseWorkflows ?? activity.workflows;
  const index = workflows.findIndex((w) => w.targetType === target.targetType);
  const pad = (n: number) => String(n).padStart(4, '0');
  return `${pad(activity.order ?? 0)}-${pad(index)}`;
}

/**
 * Turns the Category filter, which entitycore doesn't know, into the workflow types it stands
 * for. With a Type filter too, only the types matching both are sent; when none do, the request
 * asks for a run that can't exist, so the table is empty rather than unfiltered.
 */
export function withWorkflowCategoryFilter(
  params: Record<string, unknown>
): Record<string, unknown> {
  const { [WORKFLOW_CATEGORY_PARAM]: categories, ...rest } = params;
  if (!Array.isArray(categories) || categories.length === 0) return rest;

  const ofCategories = categories.flatMap((c) => getWorkflowTypesOfActivity(c as TActivityValue));
  const picked = rest.workflow_type__in;
  const workflowTypes = Array.isArray(picked)
    ? ofCategories.filter((t) => picked.includes(t))
    : ofCategories;

  if (workflowTypes.length === 0) return { ...rest, workflow_type__in: undefined, id: NO_RUN_ID };
  return { ...rest, workflow_type__in: workflowTypes };
}

/** The serialized param of the Category filter, never sent to entitycore. */
export const WORKFLOW_CATEGORY_FIELD = 'workflow_category';
const WORKFLOW_CATEGORY_PARAM = `${WORKFLOW_CATEGORY_FIELD}__in`;
const NO_RUN_ID = '00000000-0000-0000-0000-000000000000';
