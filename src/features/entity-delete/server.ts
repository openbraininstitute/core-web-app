import 'server-only';

import { captureException } from '@sentry/nextjs';
import { delay } from 'es-toolkit';
import { kebabCase, snakeCase } from 'es-toolkit/compat';
import pMap from 'p-map';

import { searchDerivations } from '@/api/entitycore/queries/general/derivation';
import {
  deleteByRoute,
  getEntitiesByRoute,
  getEntityByRoute,
} from '@/api/entitycore/queries/general/entity';
import { EntityTypeDict } from '@/api/entitycore/types/entity-type';
import ApiError, { isForbiddenOrNotFound } from '@/api/error';
import { tryCatch } from '@/api/utils';
import { getUserGroups } from '@/api/virtual-lab-svc/queries/user';
import { auth } from '@/auth';
import { getEntityByExtendedType } from '@/entity-configuration/domain/helpers';
import { makeRoles } from '@/hooks/use-user-membership';
import {
  DEFAULT_PAGE_SIZE,
  fetchAllChunkedPaginatedData,
  fetchAllPaginatedData,
} from '@/utils/pagination';

import {
  buildDeletePlan,
  collectOutputs,
  conversionConfigsOf,
  EXECUTION_ROUTES,
  generatingRunsOf,
  orderDeletes,
} from './helpers';
import {
  ActivityRoute,
  DeleteFailure,
  DeleteNodeType,
  type IDeleteActivity,
  type IDeleteLegacyCampaign,
  type IDeleteNode,
  type IDeleteTaskConfig,
  type TDeleteInput,
  type TDeleteItem,
  type TDeletePlanInput,
  type TDeletePlanResult,
  type TDeleteReferrer,
  type TDeleteResolution,
  type TDeleteResult,
  type TNestedEntity,
} from './types';

import type { WorkspaceContext } from '@/types/common';

const ID_CHUNK_SIZE = 50;
const READ_CONCURRENCY = 5;
const DELETE_CONCURRENCY = 5;
const DELETE_ATTEMPTS = 3;
const RETRY_DELAY_MS = 500;

/** Entities whose row points at an entity of the key's type; entitycore refuses that delete (409). */
const REFERRERS: Readonly<Record<string, ReadonlyArray<{ route: string; filter: string }>>> = {
  [EntityTypeDict.CellMorphology]: [
    { route: 'memodel', filter: 'morphology__id' },
    { route: 'emodel', filter: 'exemplar_morphology__id' },
  ],
  [EntityTypeDict.Emodel]: [{ route: 'memodel', filter: 'emodel__id' }],
  [EntityTypeDict.IonChannelModel]: [{ route: 'emodel', filter: 'ion_channel_model__id' }],
  [EntityTypeDict.Memodel]: [
    { route: 'single-neuron-synaptome', filter: 'me_model__id' },
    { route: 'single-neuron-simulation', filter: 'me_model__id' },
  ],
  [EntityTypeDict.SingleNeuronSynaptome]: [
    { route: 'single-neuron-synaptome-simulation', filter: 'synaptome__id' },
  ],
  [EntityTypeDict.Circuit]: [
    { route: 'circuit', filter: 'root_circuit_id' },
    { route: 'simulatable-extracellular-recording-array', filter: 'circuit_id' },
    { route: 'spike-report-file', filter: 'circuit_id' },
  ],
  [EntityTypeDict.EMCellMesh]: [{ route: 'skeletonization-config', filter: 'em_cell_mesh_id' }],
};

/** Simulation campaigns and simulations point at an entity of any type through `entity_id`. */
const SIMULATION_ROUTES = ['simulation-campaign', 'simulation'] as const;

const STIMULUS_ROUTE = kebabCase(DeleteNodeType.RecordingStimulus);
const STIMULUS_HOLDER_TYPES: readonly string[] = [
  EntityTypeDict.ElectricalCellRecording,
  EntityTypeDict.IonChannelRecording,
];

/** The older campaigns that list recordings or meshes as inputs outside the task configs. */
const LEGACY_CAMPAIGN_ROUTE: Readonly<Record<string, string>> = {
  [EntityTypeDict.IonChannelRecording]: 'ion-channel-modeling-campaign',
  [EntityTypeDict.EMCellMesh]: 'skeletonization-campaign',
};

const RESULT_TYPES: readonly string[] = [
  EntityTypeDict.ValidationResult,
  DeleteNodeType.CalibrationResult,
];

/** Results point at the entity they were made for through a filter that takes a single id. */
const RESULT_LISTS = [
  { route: 'validation-result', filter: 'validated_entity_id' },
  { route: 'memodel-calibration-result', filter: 'calibrated_entity_id' },
] as const;

function listAll<T>(
  route: string,
  filters: Record<string, string | ReadonlyArray<string>>,
  context: WorkspaceContext
): Promise<T[]> {
  return fetchAllPaginatedData<T>({
    fn: (page, pageSize) =>
      getEntitiesByRoute<T>({
        route,
        context,
        queryParams: { ...filters, page, page_size: pageSize },
      }),
    pageSize: DEFAULT_PAGE_SIZE,
  });
}

function listByIds<T>(
  route: string,
  filter: string,
  ids: readonly string[],
  context: WorkspaceContext
): Promise<T[]> {
  return fetchAllChunkedPaginatedData<T, string>({
    values: [...ids],
    chunkSize: ID_CHUNK_SIZE,
    pageSize: DEFAULT_PAGE_SIZE,
    fetchPage: ({ chunkValues, page, pageSize }) =>
      getEntitiesByRoute<T>({
        route,
        context,
        queryParams: { [filter]: chunkValues, page, page_size: pageSize },
      }),
  });
}

/** For filters that take a single id, such as `validated_entity_id`. */
async function listByEach<T>(
  route: string,
  filter: string,
  ids: readonly string[],
  context: WorkspaceContext
): Promise<T[]> {
  const lists = await pMap(ids, (id) => listAll<T>(route, { [filter]: id }, context), {
    concurrency: READ_CONCURRENCY,
  });
  return lists.flat();
}

function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.cause?.status === 404;
}

function getNode(entity: TNestedEntity, context: WorkspaceContext): Promise<IDeleteNode> {
  return getEntityByRoute<IDeleteNode>({ route: kebabCase(entity.type), id: entity.id, context });
}

async function findReferrers(
  entities: readonly TNestedEntity[],
  context: WorkspaceContext
): Promise<TDeleteReferrer[]> {
  const queries = entities.flatMap((entity) =>
    (REFERRERS[entity.type] ?? []).map((ref) => ({ entity, ...ref }))
  );
  const fromKeys = pMap(
    queries,
    async ({ entity, route, filter }) => {
      const nodes = await listAll<IDeleteNode>(route, { [filter]: entity.id }, context);
      return nodes.map((node) => ({ itemId: entity.id, node }));
    },
    { concurrency: READ_CONCURRENCY }
  );
  const simulations = Promise.all(
    SIMULATION_ROUTES.map((route) =>
      listByIds<IDeleteNode & { entity_id: string }>(
        route,
        'entity_id__in',
        entities.map(({ id }) => id),
        context
      )
    )
  ).then((lists) => lists.flat().map((node) => ({ itemId: node.entity_id, node })));
  const derivations = fetchAllChunkedPaginatedData({
    values: entities.map(({ id }) => id),
    chunkSize: ID_CHUNK_SIZE,
    pageSize: DEFAULT_PAGE_SIZE,
    fetchPage: ({ chunkValues, page, pageSize }) =>
      searchDerivations({
        context,
        filters: { used__id__in: chunkValues, page, page_size: pageSize },
      }),
  });
  const [keyed, simulated, derived] = await Promise.all([fromKeys, simulations, derivations]);
  const fromDerivations = derived.map(({ used, generated }) => ({
    itemId: used.id,
    node: { id: generated.id, type: generated.type ?? '' },
  }));
  return [...keyed.flat(), ...simulated, ...fromDerivations];
}

/** A derivation only gives the derived entity's id; read its name for the reason text. */
async function nameReferrer(
  referrers: readonly TDeleteReferrer[],
  setIds: ReadonlySet<string>,
  context: WorkspaceContext
): Promise<TDeleteReferrer[]> {
  const first = referrers.find(({ node }) => !setIds.has(node.id));
  if (!first || first.node.name || !first.node.type) return [...referrers];
  const { data } = await tryCatch(getNode(first.node, context));
  return referrers.map((referrer) =>
    referrer === first ? { ...referrer, node: { ...referrer.node, name: data?.name } } : referrer
  );
}

async function isProjectAdmin(virtualLabId: string, projectId: string): Promise<boolean> {
  const { data } = await tryCatch(getUserGroups());
  return makeRoles(data ?? undefined, virtualLabId, projectId).isProjectAdmin;
}

async function resolve(input: TDeletePlanInput): Promise<TDeleteResolution> {
  const config = getEntityByExtendedType({ type: input.extendedType });
  if (!config?.isDeletable) return { ok: false, reason: DeleteFailure.NotDeletable };

  const context = { virtualLabId: input.virtualLabId, projectId: input.projectId };
  const routes = new Map<string, string>();
  const remember = <T extends { id: string; type: string }>(route: string, nodes: T[]): T[] =>
    nodes.map((node) => {
      routes.set(node.id, route);
      return { ...node, type: node.type || snakeCase(route) };
    });
  const readNode = (nested: TNestedEntity) => {
    const route = kebabCase(nested.type);
    return getNode(nested, context).then((node) => remember(route, [node])[0]);
  };

  const entity = await readNode({ id: input.id, type: config.type }).catch((error: unknown) => {
    if (isForbiddenOrNotFound(error)) return null;
    throw error;
  });
  if (!entity) return { ok: false, reason: DeleteFailure.NotFound };

  const projectId = entity.authorized_project_id;
  const legacyRoute = LEGACY_CAMPAIGN_ROUTE[entity.type];
  const [configs, activities, legacyCampaigns, session] = await Promise.all([
    listAll<IDeleteTaskConfig>('task-config', { authorized_project_id: projectId }, context).then(
      (list) => remember('task-config', list)
    ),
    Promise.all(
      EXECUTION_ROUTES.map((route) =>
        listAll<IDeleteActivity>(route, { generated__id: entity.id }, context).then((list) =>
          remember(route, list)
        )
      )
    ).then((lists) => lists.flat()),
    legacyRoute
      ? listAll<IDeleteLegacyCampaign>(legacyRoute, { authorized_project_id: projectId }, context)
      : Promise.resolve([]),
    auth(),
  ]);

  const runs = generatingRunsOf(entity.id, activities, configs);
  const outputs = (
    await pMap(
      collectOutputs(entity.id, runs, configs),
      (output) =>
        readNode(output).catch((error: unknown) => {
          if (isNotFound(error)) return null;
          throw error;
        }),
      { concurrency: READ_CONCURRENCY }
    )
  ).filter((output) => output !== null);
  const conversionConfigs = conversionConfigsOf(entity, configs);

  const entities = [entity, ...outputs];
  const holderIds = entities.filter(({ type }) => !RESULT_TYPES.includes(type)).map(({ id }) => id);
  const [results, stimuli, conversionRuns] = await Promise.all([
    Promise.all(
      RESULT_LISTS.map(({ route, filter }) =>
        listByEach<IDeleteNode>(route, filter, holderIds, context).then((list) =>
          remember(route, list)
        )
      )
    ).then((lists) => lists.flat()),
    listByIds<IDeleteNode>(
      STIMULUS_ROUTE,
      'recording_id__in',
      entities.filter(({ type }) => STIMULUS_HOLDER_TYPES.includes(type)).map(({ id }) => id),
      context
    ).then((list) => remember(STIMULUS_ROUTE, list)),
    listByIds<IDeleteActivity>(
      ActivityRoute.TaskActivity,
      'used__id__in',
      conversionConfigs.map(({ id }) => id),
      context
    ).then((list) => remember(ActivityRoute.TaskActivity, list)),
  ]);
  const dependents = [...results, ...stimuli];

  const deletable = [...entities, ...dependents];
  const [usingActivities, referrers, admin] = await Promise.all([
    Promise.all(
      Object.values(ActivityRoute).map((route) =>
        listByIds<IDeleteActivity>(
          route,
          'used__id__in',
          deletable.map(({ id }) => id),
          context
        )
      )
    ).then((lists) => lists.flat()),
    findReferrers(entities, context),
    isProjectAdmin(input.virtualLabId, projectId),
  ]);
  const setIds = new Set([
    ...deletable.map(({ id }) => id),
    ...runs.map(({ id }) => id),
    ...conversionConfigs.map(({ id }) => id),
    ...conversionRuns.map(({ id }) => id),
  ]);

  const plan = buildDeletePlan({
    entity,
    entityTypeLabel: config.title,
    runs,
    outputs,
    dependents,
    configs,
    conversionConfigs,
    conversionRuns,
    legacyCampaigns,
    usingActivities,
    referrers: await nameReferrer(referrers, setIds, context),
    userId: session?.user?.id ?? null,
    isProjectAdmin: admin,
  });

  return {
    ok: true,
    plan,
    conversionRunIds: new Set(conversionRuns.map(({ id }) => id)),
    routes,
  };
}

export async function resolveDeletePlan(input: TDeletePlanInput): Promise<TDeletePlanResult> {
  const resolution = await resolve(input);
  return resolution.ok ? { ok: true, plan: resolution.plan } : resolution;
}

/** `null` when the item is gone (a 404 too, so a second try after a cut-off is safe). */
async function deleteItem(
  item: TDeleteItem,
  route: string,
  context: WorkspaceContext
): Promise<unknown> {
  for (let attempt = 1; ; attempt += 1) {
    const error = await deleteByRoute({ route, id: item.id, context }).then(
      () => null,
      (reason: unknown) => reason
    );
    if (!error || isNotFound(error)) return null;
    const status = error instanceof ApiError ? error.cause?.status : undefined;
    const retriable = status === undefined || status >= 500;
    if (!retriable || attempt >= DELETE_ATTEMPTS) return error;
    await delay(RETRY_DELAY_MS * 2 ** (attempt - 1));
  }
}

function sameIds(items: readonly TDeleteItem[], ids: readonly string[]): boolean {
  const confirmed = new Set(ids);
  return items.length === confirmed.size && items.every(({ id }) => confirmed.has(id));
}

export async function executeDeletePlan(input: TDeleteInput): Promise<TDeleteResult> {
  const resolution = await resolve(input);
  if (!resolution.ok) return resolution;

  const { plan, conversionRunIds, routes } = resolution;
  if (plan.blocker) return { ok: false, reason: DeleteFailure.Blocked, plan };
  if (!sameIds(plan.items, input.confirmedIds)) {
    return { ok: false, reason: DeleteFailure.Changed, plan };
  }

  const context = { virtualLabId: input.virtualLabId, projectId: input.projectId };
  const deleted: TDeleteItem[] = [];
  for (const group of orderDeletes(plan.items, conversionRunIds)) {
    const results = await pMap(
      group,
      async (item) => ({
        item,
        error: await deleteItem(item, routes.get(item.id) ?? kebabCase(item.type), context),
      }),
      { concurrency: DELETE_CONCURRENCY }
    );
    deleted.push(...results.filter(({ error }) => !error).map(({ item }) => item));
    const failed = results.find(({ error }) => error);
    if (failed) {
      const deletedIds = new Set(deleted.map(({ id }) => id));
      const remaining = plan.items.filter(({ id }) => !deletedIds.has(id));
      captureException(failed.error, {
        tags: { section: 'data', feature: 'entity-delete' },
        extra: {
          entity: { id: plan.id, type: plan.type },
          failed: failed.item,
          deleted: deleted.map(({ id, type }) => ({ id, type })),
          remaining: remaining.map(({ id, type }) => ({ id, type })),
        },
      });
      return { ok: false, reason: DeleteFailure.Partial, deleted, remaining };
    }
  }

  return { ok: true, deleted };
}
