import { groupBy, uniqBy, upperFirst } from 'es-toolkit';
import { match } from 'ts-pattern';

import { EntityTypeDict, type TEntityTypeDict } from '@/api/entitycore/types/entity-type';
import { ActivityTypeDict } from '@/api/entitycore/types/shared/activity';
import { EntityCoreConfiguration } from '@/entity-configuration/domain';
import { getEntityByCoreType } from '@/entity-configuration/domain/helpers';

import {
  ActivityRoute,
  DeleteBlockerKind,
  DeleteFailure,
  DeleteItemRole,
  DeleteNodeType,
  DeleteTaskConfigType,
  EXECUTION_ACTIVITY_SUFFIX,
  type IDeleteActivity,
  type IDeleteFacts,
  type IDeleteNode,
  type IDeleteTaskConfig,
  MAX_DELETE_ITEMS,
  type TActivityRoute,
  type TDeleteBlocker,
  type TDeleteFailureResult,
  type TDeleteItem,
  type TDeleteItemRole,
  type TDeletePlan,
  type TNestedEntity,
} from './types';

import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';

/** Routes of the activities that run a workflow; config-generation activities are not among them. */
export const EXECUTION_ROUTES = [
  ActivityRoute.TaskActivity,
  ActivityRoute.IonChannelModelingExecution,
  ActivityRoute.SkeletonizationExecution,
  ActivityRoute.SimulationExecution,
  ActivityRoute.AnalysisNotebookExecution,
] as const satisfies readonly TActivityRoute[];

const NON_EXECUTION_ACTIVITY_TYPES: readonly string[] = [
  ActivityTypeDict.validation,
  ActivityTypeDict.calibration,
];

const TYPE_LABEL: Readonly<Record<string, string>> = {
  [EntityTypeDict.ValidationResult]: 'Validation result',
  [DeleteNodeType.CalibrationResult]: 'Calibration result',
  [DeleteNodeType.RecordingStimulus]: 'Recording stimulus',
  [EntityTypeDict.TaskResult]: 'Task result',
  [EntityTypeDict.TaskConfig]: 'Workflow configuration',
  [ActivityTypeDict.validation]: 'Validation',
  [ActivityTypeDict.calibration]: 'Calibration',
};

const EXECUTION_LABEL = 'Workflow execution';

export const GONE_TEXT = 'This entity no longer exists.';
export const NOT_DELETABLE_TEXT = 'This entity cannot be deleted.';

/** Deleted first: an entity whose row points at another output goes before it. */
const OUTPUT_DELETE_TIER: Readonly<Record<string, number>> = {
  [EntityTypeDict.ValidationResult]: -1,
  [DeleteNodeType.CalibrationResult]: -1,
  [EntityTypeDict.SingleNeuronSynaptome]: 0,
  [EntityTypeDict.Memodel]: 1,
  [EntityTypeDict.Emodel]: 2,
};
const LAST_OUTPUT_TIER = 3;

/** The reason a public entity cannot be deleted, known before asking the server. */
export function publicReason(noun: string): string {
  return `This ${noun} cannot be deleted because it is public.`;
}

export function checkFailedReason(noun: string): string {
  return `Couldn't check whether this ${noun} can be deleted.`;
}

export function signedOutReason(noun: string): string {
  return `Your session has expired. Sign in again to delete this ${noun}.`;
}

function isDeletableType(type: string): boolean {
  return Object.values(EntityCoreConfiguration).some(
    (config) => config.type === type && config.isDeletable
  );
}

export function typeLabelOf(type: string): string {
  return (
    TYPE_LABEL[type] ??
    getEntityByCoreType({ type: type as TEntityTypeDict })?.title ??
    upperFirst(type.replaceAll('_', ' '))
  );
}

/** A type label as a noun inside a sentence: "Morphology" → "morphology"; "ME-model", "EM mesh" stay. */
export function nounOf(label: string): string {
  return /^[A-Z]{2}|^[A-Z]-/.test(label) ? label : label.charAt(0).toLowerCase() + label.slice(1);
}

function isExecutionRun(activity: IDeleteActivity): boolean {
  return (
    activity.type !== DeleteNodeType.TaskActivity ||
    (activity.task_activity_type ?? '').endsWith(EXECUTION_ACTIVITY_SUFFIX)
  );
}

function inputIdsOf(activity: IDeleteActivity, configs: readonly IDeleteTaskConfig[]): Set<string> {
  const used = new Set(activity.used.map(({ id }) => id));
  const configInputs = configs
    .filter(({ id }) => used.has(id))
    .flatMap(({ inputs }) => inputs.map(({ id }) => id));
  return new Set([...used, ...configInputs]);
}

/** The runs that made the entity; a run that only changed it in place lists it as an input too. */
export function generatingRunsOf(
  entityId: string,
  activities: readonly IDeleteActivity[],
  configs: readonly IDeleteTaskConfig[]
): IDeleteActivity[] {
  return activities.filter(
    (activity) => isExecutionRun(activity) && !inputIdsOf(activity, configs).has(entityId)
  );
}

/** Everything the runs made besides the entity, minus what they only changed in place. */
export function collectOutputs(
  entityId: string,
  runs: readonly IDeleteActivity[],
  configs: readonly IDeleteTaskConfig[]
): TNestedEntity[] {
  const outputs = runs.flatMap((run) => {
    const inputs = inputIdsOf(run, configs);
    return run.generated.filter(({ id }) => id !== entityId && !inputs.has(id));
  });
  return uniqBy(outputs, ({ id }) => id);
}

export function conversionConfigsOf(
  entity: TNestedEntity,
  configs: readonly IDeleteTaskConfig[]
): IDeleteTaskConfig[] {
  if (entity.type !== EntityTypeDict.EMCellMesh) return [];
  return configs.filter(
    (config) =>
      config.task_config_type === DeleteTaskConfigType.EmCellMeshConversion &&
      config.inputs.some(({ id }) => id === entity.id)
  );
}

function workflowNameOfConfig(
  config: IDeleteTaskConfig,
  configs: readonly IDeleteTaskConfig[]
): string {
  const generator = config.task_config_generator_id
    ? configs.find(({ id }) => id === config.task_config_generator_id)
    : undefined;
  return generator?.name ?? config.name;
}

/** The workflow a run belongs to: the campaign of the config it used, or that config. */
function workflowNameOf(
  activity: IDeleteActivity,
  configs: readonly IDeleteTaskConfig[]
): string | null {
  const config = configs.find(({ id }) => activity.used.some((used) => used.id === id));
  return config ? workflowNameOfConfig(config, configs) : null;
}

function itemOf(
  node: IDeleteNode,
  role: TDeleteItemRole,
  typeLabel: string,
  name?: string | null
): TDeleteItem {
  return {
    id: node.id,
    type: node.type,
    typeLabel,
    name: name?.trim() || node.name?.trim() || typeLabel,
    role,
  };
}

function firstBlocker(facts: IDeleteFacts, items: readonly TDeleteItem[]): TDeleteBlocker | null {
  const itemById = new Map(items.map((item) => [item.id, item]));
  const entityIds = new Set(
    items
      .filter(({ role }) => role !== DeleteItemRole.Run && role !== DeleteItemRole.Config)
      .map(({ id }) => id)
  );
  const blocker = (
    kind: TDeleteBlocker['kind'],
    itemId: string,
    by?: { name?: string | null; typeLabel?: string; deletable?: boolean }
  ): TDeleteBlocker => {
    const item = itemById.get(itemId);
    return {
      kind,
      selectedTypeLabel: facts.entityTypeLabel,
      entityId: itemId,
      entityName: item?.name ?? '',
      entityTypeLabel: item?.typeLabel ?? '',
      byName: by?.name ?? undefined,
      byTypeLabel: by?.typeLabel,
      byDeletable: by?.deletable,
    };
  };
  const nodes: readonly IDeleteNode[] = [
    facts.entity,
    ...facts.outputs,
    ...facts.dependents,
    ...facts.conversionConfigs,
    ...facts.conversionRuns,
    ...facts.runs,
  ];

  const publicNode = nodes.find(({ authorized_public }) => authorized_public);
  if (publicNode) return blocker(DeleteBlockerKind.Public, publicNode.id);

  const conversionIds = new Set(facts.conversionConfigs.map(({ id }) => id));
  for (const config of facts.configs) {
    const input = config.inputs.find(({ id }) => entityIds.has(id));
    const ownConversion =
      conversionIds.has(config.id) && config.inputs.every(({ id }) => entityIds.has(id));
    if (input && !ownConversion) {
      return blocker(DeleteBlockerKind.WorkflowInput, input.id, {
        name: workflowNameOfConfig(config, facts.configs),
      });
    }
  }

  for (const campaign of facts.legacyCampaigns) {
    const input = [...(campaign.input_recordings ?? []), ...(campaign.input_meshes ?? [])].find(
      ({ id }) => entityIds.has(id)
    );
    if (input) return blocker(DeleteBlockerKind.WorkflowInput, input.id, { name: campaign.name });
  }

  for (const activity of facts.usingActivities) {
    const used = itemById.has(activity.id)
      ? undefined
      : activity.used.find(({ id }) => entityIds.has(id));
    if (used) {
      return NON_EXECUTION_ACTIVITY_TYPES.includes(activity.type)
        ? blocker(DeleteBlockerKind.UsedByRun, used.id, { typeLabel: typeLabelOf(activity.type) })
        : blocker(DeleteBlockerKind.WorkflowInput, used.id, {
            name: workflowNameOf(activity, facts.configs),
          });
    }
  }

  const referrer = facts.referrers.find(({ node }) => !itemById.has(node.id));
  if (referrer) {
    return blocker(DeleteBlockerKind.UsedByEntity, referrer.itemId, {
      name: referrer.node.name,
      typeLabel: referrer.node.type ? typeLabelOf(referrer.node.type) : undefined,
      deletable: isDeletableType(referrer.node.type),
    });
  }

  if (!facts.isProjectAdmin) {
    const foreign = nodes.find(
      ({ created_by }) => !facts.userId || created_by?.id !== facts.userId
    );
    if (foreign) return blocker(DeleteBlockerKind.NotAllowed, foreign.id);
  }

  if (items.length > MAX_DELETE_ITEMS) return blocker(DeleteBlockerKind.TooMany, facts.entity.id);

  return null;
}

export function buildDeletePlan(facts: IDeleteFacts): TDeletePlan {
  const { entity, configs } = facts;
  const items = uniqBy(
    [
      itemOf(entity, DeleteItemRole.Selected, facts.entityTypeLabel),
      ...facts.outputs.map((node) => itemOf(node, DeleteItemRole.Output, typeLabelOf(node.type))),
      ...facts.dependents.map((node) =>
        itemOf(node, DeleteItemRole.Dependent, typeLabelOf(node.type))
      ),
      ...facts.conversionConfigs.map((node) =>
        itemOf(node, DeleteItemRole.Config, typeLabelOf(node.type))
      ),
      ...facts.conversionRuns.map((run) =>
        itemOf(
          run,
          DeleteItemRole.Run,
          EXECUTION_LABEL,
          workflowNameOf(run, facts.conversionConfigs)
        )
      ),
      ...facts.runs.map((run) =>
        itemOf(run, DeleteItemRole.Run, EXECUTION_LABEL, workflowNameOf(run, configs))
      ),
    ],
    ({ id }) => id
  );

  return {
    id: entity.id,
    type: entity.type,
    name: items[0].name,
    items,
    blocker: firstBlocker(facts, items),
  };
}

/** The plan's items as groups deleted one after another, each before what it points at. */
export function orderDeletes(
  items: readonly TDeleteItem[],
  conversionRunIds: ReadonlySet<string>
): TDeleteItem[][] {
  const byRole = groupBy(items, ({ role }) => role);
  const runs = byRole[DeleteItemRole.Run] ?? [];
  const entities = [
    ...(byRole[DeleteItemRole.Selected] ?? []),
    ...(byRole[DeleteItemRole.Output] ?? []),
  ];
  const tiers = groupBy(entities, ({ type }) => OUTPUT_DELETE_TIER[type] ?? LAST_OUTPUT_TIER);

  return [
    byRole[DeleteItemRole.Dependent] ?? [],
    runs.filter(({ id }) => conversionRunIds.has(id)),
    byRole[DeleteItemRole.Config] ?? [],
    ...Object.keys(tiers)
      .map(Number)
      .sort((a, b) => a - b)
      .map((tier) => tiers[tier]),
    runs.filter(({ id }) => !conversionRunIds.has(id)),
  ].filter((group) => group.length > 0);
}

/** "This ME-model cannot be deleted because …", then what the user can do about it. */
export function blockerReason(blocker: TDeleteBlocker, selectedId: string): string {
  const selected = nounOf(blocker.selectedTypeLabel);
  const onSelected = blocker.entityId === selectedId;
  const item = onSelected
    ? 'it'
    : `the ${nounOf(blocker.entityTypeLabel)} “${blocker.entityName}” that would be deleted with it`;
  const cannot = `This ${selected} cannot be deleted because`;

  return match(blocker.kind)
    .with(DeleteBlockerKind.Public, () =>
      onSelected
        ? publicReason(selected)
        : `${cannot} ${item} is public. Public entities cannot be deleted.`
    )
    .with(DeleteBlockerKind.WorkflowInput, () => {
      const workflow = blocker.byName ? `the workflow “${blocker.byName}”` : 'a workflow';
      return `${cannot} ${item} is an input of ${workflow}.`;
    })
    .with(
      DeleteBlockerKind.UsedByRun,
      () => `${cannot} ${item} was used by a ${nounOf(blocker.byTypeLabel ?? 'workflow')} run.`
    )
    .with(DeleteBlockerKind.UsedByEntity, () => {
      if (!blocker.byTypeLabel) return `${cannot} another entity uses ${item}.`;
      const label = nounOf(blocker.byTypeLabel);
      const referrer = blocker.byName ? `the ${label} “${blocker.byName}”` : `another ${label}`;
      const reason = `${cannot} ${item} is used by ${referrer}.`;
      return blocker.byDeletable ? `${reason} Delete ${referrer} first, then try again.` : reason;
    })
    .with(
      DeleteBlockerKind.NotAllowed,
      () =>
        `${cannot} ${item} was created by someone else. Ask the creator or a project administrator to delete it.`
    )
    .with(
      DeleteBlockerKind.TooMany,
      () =>
        `${cannot} it would also delete more than ${MAX_DELETE_ITEMS.toLocaleString('en')} linked items, more than one delete can handle.`
    )
    .exhaustive();
}

/** "validation result" → "validation results", "recording stimulus" → "recording stimuli" */
function pluralOf(noun: string): string {
  return noun.endsWith('us') ? `${noun.slice(0, -2)}i` : `${noun}s`;
}

/** Whether a partial delete already removed the selected entity, given what is left. */
export function isSelectedDeleted(remaining: readonly TDeleteItem[]): boolean {
  return !remaining.some(({ role }) => role === DeleteItemRole.Selected);
}

/** The dialog's list: one line per item, results of the same type counted on one line. */
export function goesWithOf(items: readonly TDeleteItem[]): string[] {
  const lineOf = ({ typeLabel, name }: TDeleteItem) => `${typeLabel}: ${name}`;
  const byRole = groupBy(items, ({ role }) => role);
  const results = Object.values(
    groupBy(byRole[DeleteItemRole.Dependent] ?? [], ({ typeLabel }) => typeLabel)
  ).map((group) =>
    group.length === 1
      ? lineOf(group[0])
      : `${group.length} ${pluralOf(nounOf(group[0].typeLabel))}`
  );

  const lines = [
    ...(byRole[DeleteItemRole.Output] ?? []).map(lineOf),
    ...results,
    ...(byRole[DeleteItemRole.Config] ?? []).map(lineOf),
    ...(byRole[DeleteItemRole.Run] ?? []).map(lineOf),
  ];
  return Object.values(groupBy(lines, (line) => line)).map((same) =>
    same.length === 1 ? same[0] : `${same[0]} (${same.length})`
  );
}

/** The detail-page types to refresh after a delete, from the entitycore types that were deleted. */
export function extendedTypesOf(types: readonly string[]): TExtendedEntitiesTypeDict[] {
  const deleted = new Set(types);
  return Object.values(EntityCoreConfiguration)
    .filter(({ type }) => deleted.has(type))
    .map(({ extendedType }) => extendedType);
}

function failureMessageOf(result: TDeleteFailureResult): string {
  return match(result)
    .with({ reason: DeleteFailure.NotFound }, () => GONE_TEXT)
    .with({ reason: DeleteFailure.NotDeletable }, () => NOT_DELETABLE_TEXT)
    .with(
      { reason: DeleteFailure.Changed },
      () =>
        'The linked items changed after this dialog was opened. Nothing was deleted. Review the list and confirm again.'
    )
    .with(
      { reason: DeleteFailure.Blocked },
      () => 'The linked items changed after this dialog was opened. Nothing was deleted.'
    )
    .with(
      { reason: DeleteFailure.CheckFailed },
      () => 'The linked items could not be checked. Nothing was deleted. Try again.'
    )
    .with(
      { reason: DeleteFailure.SignedOut },
      () => 'Your session has expired. Nothing was deleted. Sign in again, then try again.'
    )
    .with({ reason: DeleteFailure.Partial }, ({ deleted, remaining }) => {
      const left = remaining.map(({ typeLabel, name }) => `${nounOf(typeLabel)} “${name}”`);
      const summary = `${deleted.length} of ${deleted.length + remaining.length} items were deleted. Not deleted: ${left.join(', ')}.`;
      return isSelectedDeleted(remaining)
        ? summary
        : `${summary} Delete the entity again to finish.`;
    })
    .exhaustive();
}

export class DeleteFailedError extends Error {
  readonly result: TDeleteFailureResult;

  constructor(result: TDeleteFailureResult) {
    super(failureMessageOf(result));
    this.name = 'DeleteFailedError';
    this.result = result;
  }
}

/** The reason a confirmed delete was refused because a blocker appeared, for the dialog. */
export function refusalOf(error: Error | null): string | null {
  if (!(error instanceof DeleteFailedError) || !('plan' in error.result)) return null;
  const { blocker, id } = error.result.plan;
  return blocker ? blockerReason(blocker, id) : null;
}
