import { groupBy, uniqBy, upperFirst } from 'es-toolkit';
import { match } from 'ts-pattern';

import { EntityTypeDict } from '@/api/entitycore/types/entity-type';
import { EntityCoreConfiguration } from '@/entity-configuration/domain';

import {
  ActivityRoute,
  DeleteBlockerKind,
  DeleteFailure,
  DeleteItemRole,
  type IDeleteActivity,
  type IDeleteFacts,
  type IDeleteNode,
  type IDeleteTaskConfig,
  type TActivityRoute,
  type TDeleteBlocker,
  type TDeleteItem,
  type TDeleteItemRole,
  type TDeletePlan,
  type TDeleteResult,
  type TNestedEntity,
} from './types';

import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { TIconName } from '@/ui/molecules/icon';
import type { IGoesWith } from '@/ui/segments/confirm-delete-dialog';

/** Routes of the activities that run a workflow; config-generation activities are not among them. */
export const EXECUTION_ROUTES = [
  ActivityRoute.TaskActivity,
  ActivityRoute.IonChannelModelingExecution,
  ActivityRoute.SkeletonizationExecution,
  ActivityRoute.SimulationExecution,
  ActivityRoute.AnalysisNotebookExecution,
] as const satisfies readonly TActivityRoute[];

export const CONVERSION_CONFIG_TYPE = 'em_cell_mesh_conversion__config';

const NON_EXECUTION_ACTIVITY_TYPES: readonly string[] = ['validation', 'calibration'];

const TYPE_LABEL: Readonly<Record<string, string>> = {
  [EntityTypeDict.ValidationResult]: 'Validation result',
  memodel_calibration_result: 'Calibration result',
  [EntityTypeDict.TaskResult]: 'Task result',
  [EntityTypeDict.TaskConfig]: 'Workflow configuration',
  validation: 'Validation',
  calibration: 'Calibration',
};

const RUN_LABEL = 'Run';

export type TDeleteFailureResult = Exclude<TDeleteResult, { ok: true }>;

/** Deleted first: an entity whose row points at another output goes before it. */
const OUTPUT_DELETE_TIER: Readonly<Record<string, number>> = {
  [EntityTypeDict.ValidationResult]: -1,
  memodel_calibration_result: -1,
  [EntityTypeDict.SingleNeuronSynaptome]: 0,
  [EntityTypeDict.Memodel]: 1,
  [EntityTypeDict.Emodel]: 2,
};
const LAST_OUTPUT_TIER = 3;

const ROLE_ICON: Readonly<Record<TDeleteItemRole, TIconName>> = {
  [DeleteItemRole.Selected]: 'cube',
  [DeleteItemRole.Output]: 'cube',
  [DeleteItemRole.Dependent]: 'check',
  [DeleteItemRole.Config]: 'layers',
  [DeleteItemRole.Run]: 'history',
};

export function typeLabelOf(type: string): string {
  return (
    TYPE_LABEL[type] ??
    Object.values(EntityCoreConfiguration).find((config) => config.type === type)?.title ??
    upperFirst(type.replaceAll('_', ' '))
  );
}

/** A type label as a noun inside a sentence: "Morphology" → "morphology"; "ME-model", "EM mesh" stay. */
export function nounOf(label: string): string {
  return /^[A-Z]{2}|^[A-Z]-/.test(label) ? label : label.charAt(0).toLowerCase() + label.slice(1);
}

export function isExecutionRun(activity: IDeleteActivity): boolean {
  return (
    activity.type !== 'task_activity' || (activity.task_activity_type ?? '').endsWith('__execution')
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
      config.task_config_type === CONVERSION_CONFIG_TYPE &&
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
export function workflowNameOf(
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
    by?: { name?: string | null; typeLabel?: string }
  ): TDeleteBlocker => {
    const item = itemById.get(itemId);
    return {
      kind,
      entityId: itemId,
      entityName: item?.name ?? '',
      entityTypeLabel: item?.typeLabel ?? '',
      byName: by?.name ?? undefined,
      byTypeLabel: by?.typeLabel,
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
    const input = conversionIds.has(config.id)
      ? undefined
      : config.inputs.find(({ id }) => entityIds.has(id));
    if (input) {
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
      typeLabel: typeLabelOf(referrer.node.type),
    });
  }

  if (!facts.isProjectAdmin) {
    const foreign = nodes.find(
      ({ created_by }) => !facts.userId || created_by?.id !== facts.userId
    );
    if (foreign) return blocker(DeleteBlockerKind.NotAllowed, foreign.id);
  }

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
        itemOf(run, DeleteItemRole.Run, RUN_LABEL, workflowNameOf(run, facts.conversionConfigs))
      ),
      ...facts.runs.map((run) =>
        itemOf(run, DeleteItemRole.Run, RUN_LABEL, workflowNameOf(run, configs))
      ),
    ],
    ({ id }) => id
  );

  const keptWorkflows = [
    ...new Set(facts.runs.flatMap((run) => workflowNameOf(run, configs) ?? [])),
  ];

  return {
    id: entity.id,
    type: entity.type,
    typeLabel: facts.entityTypeLabel,
    name: items[0].name,
    items,
    blocker: firstBlocker(facts, items),
    keptWorkflows,
  };
}

/**
 * The plan's items as groups deleted one after another: results before the entity they point
 * at, a mesh's conversion runs and config before the mesh, referrers before what they refer to,
 * and the generating runs last, so whatever is left after a failure still leads to its run.
 */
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

export function blockerReason(blocker: TDeleteBlocker, selectedId: string): string {
  const noun = nounOf(blocker.entityTypeLabel);
  const subject =
    blocker.entityId === selectedId ? `This ${noun}` : `The ${noun} “${blocker.entityName}”`;

  return match(blocker.kind)
    .with(DeleteBlockerKind.Public, () =>
      blocker.entityId === selectedId
        ? 'Public entities cannot be deleted.'
        : `${subject} is public. Public entities cannot be deleted.`
    )
    .with(DeleteBlockerKind.WorkflowInput, () =>
      blocker.byName
        ? `${subject} is used as an input of the workflow “${blocker.byName}”.`
        : `${subject} is used as an input of a workflow.`
    )
    .with(
      DeleteBlockerKind.UsedByRun,
      () => `${subject} is used by a ${nounOf(blocker.byTypeLabel ?? RUN_LABEL)} run.`
    )
    .with(
      DeleteBlockerKind.UsedByEntity,
      () =>
        `${subject} is used by the ${nounOf(blocker.byTypeLabel ?? '')} “${blocker.byName ?? ''}”.`
    )
    .with(
      DeleteBlockerKind.NotAllowed,
      () => 'Only the creator or a project administrator can delete this entity.'
    )
    .exhaustive();
}

/** The dialog's list: one line per item, results of the same type counted on one line. */
export function goesWithOf(items: readonly TDeleteItem[]): IGoesWith[] {
  const lineOf = ({ role, typeLabel, name }: TDeleteItem): IGoesWith => ({
    icon: ROLE_ICON[role],
    text: `${typeLabel}: ${name}`,
  });
  const byRole = groupBy(items, ({ role }) => role);
  const results = Object.values(
    groupBy(byRole[DeleteItemRole.Dependent] ?? [], ({ typeLabel }) => typeLabel)
  ).map((group) =>
    group.length === 1
      ? lineOf(group[0])
      : {
          icon: ROLE_ICON[DeleteItemRole.Dependent],
          text: `${group.length} ${nounOf(group[0].typeLabel)}s`,
        }
  );

  const lines = [
    ...(byRole[DeleteItemRole.Output] ?? []).map(lineOf),
    ...results,
    ...(byRole[DeleteItemRole.Config] ?? []).map(lineOf),
    ...(byRole[DeleteItemRole.Run] ?? []).map(lineOf),
  ];
  return Object.values(groupBy(lines, ({ text }) => text)).map((same) =>
    same.length === 1 ? same[0] : { ...same[0], text: `${same[0].text} (${same.length})` }
  );
}

/** The detail-page types to refresh after a delete, from the entitycore types that were deleted. */
export function extendedTypesOf(types: readonly string[]): TExtendedEntitiesTypeDict[] {
  const deleted = new Set(types);
  return Object.values(EntityCoreConfiguration)
    .filter(({ type }) => deleted.has(type))
    .map(({ extendedType }) => extendedType);
}

export function failureMessageOf(result: TDeleteFailureResult): string {
  return match(result)
    .with({ reason: DeleteFailure.NotFound }, () => 'This entity no longer exists.')
    .with({ reason: DeleteFailure.NotDeletable }, () => 'This entity cannot be deleted.')
    .with(
      { reason: DeleteFailure.Changed },
      () =>
        'The linked items changed after this dialog was opened. Nothing was deleted. Review the list and confirm again.'
    )
    .with(
      { reason: DeleteFailure.Blocked },
      () => 'The linked items changed after this dialog was opened. Nothing was deleted.'
    )
    .with({ reason: DeleteFailure.Partial }, ({ deleted, remaining }) => {
      const left = remaining.map(({ typeLabel, name }) => `${nounOf(typeLabel)} “${name}”`);
      return `${deleted.length} of ${deleted.length + remaining.length} items were deleted. Not deleted: ${left.join(', ')}. Delete the entity again to finish.`;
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
