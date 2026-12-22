import { useQuery } from '@tanstack/react-query';
import { isNil, isNotNil } from 'es-toolkit';
import { lazy } from 'react';
import { match, P } from 'ts-pattern';

import { getEntity } from '@/api/entitycore/queries/general/entity';
import { EntityTypeDict } from '@/api/entitycore/types';
import { entityConfigOf, routeOfType } from '@/features/logbook/api/entities';
import { keyBuilder } from '@/ui/use-query-keys/data';

import type { ComponentType } from 'react';
import type { IEntity, IViewer3dProps, IViewTarget } from '@/features/logbook/types';
import type { WorkspaceContext } from '@/types/common';

// Each loads on first use, so the editor never pulls in three.js until someone asks.
const VIEWERS: Readonly<Partial<Record<string, ComponentType<IViewer3dProps>>>> = {
  [EntityTypeDict.Circuit]: lazy(
    () => import('@/features/logbook/editor/blocks/viewer-3d/circuit')
  ),
  [EntityTypeDict.CellMorphology]: lazy(
    () => import('@/features/logbook/editor/blocks/viewer-3d/morphology')
  ),
  [EntityTypeDict.Memodel]: lazy(
    () => import('@/features/logbook/editor/blocks/viewer-3d/memodel')
  ),
  [EntityTypeDict.EMCellMesh]: lazy(
    () => import('@/features/logbook/editor/blocks/viewer-3d/em-cell-mesh')
  ),
  [EntityTypeDict.SimulatableExtracellularRecordingArray]: lazy(
    () => import('@/features/logbook/editor/blocks/viewer-3d/electrode-array')
  ),
};

/** The entity a simulation ran on; its type is undefined when EntityCore doesn't send it. */
type TRanOn = { readonly type: string | undefined; readonly entityId: string };
type TSimulated = (entity: IEntity) => TRanOn | null;

const byEntityType: TSimulated = (entity) =>
  isNil(entity.entity_id) ? null : { type: entity.entity_type, entityId: entity.entity_id };

/**
 * Simulations show the entity they ran on, as the workflows page does: EntityCore names its type,
 * so a circuit campaign opens the circuit viewer, a memodel one the ME-model viewer, and an ion
 * channel one has none. A new kind of simulation adds one line here.
 */
const SIMULATED: Readonly<Partial<Record<string, TSimulated>>> = {
  [EntityTypeDict.SimulationCampaign]: byEntityType,
  [EntityTypeDict.Simulation]: byEntityType,
  [EntityTypeDict.SingleNeuronSimulation]: (entity) =>
    isNil(entity.me_model) ? null : { type: EntityTypeDict.Memodel, entityId: entity.me_model.id },
};

/** The EntityCore type a card's type extends: `microcircuit_simulation` is a `simulation_campaign`. */
const baseTypeOf = (type: string): string | null =>
  entityConfigOf(type)?.type ?? (isNotNil(routeOfType(type)) ? type : null);

interface ITargetInput {
  readonly type: string;
  readonly entityId: string;
  readonly entity: IEntity | undefined;
}

/** What a simulation card ran on, or null for any other card or one still loading. */
function ranOnOf({ type, entity }: Omit<ITargetInput, 'entityId'>): TRanOn | null {
  const simulated = SIMULATED[baseTypeOf(type) ?? ''];
  return isNil(simulated) || isNil(entity) ? null : simulated(entity);
}

/**
 * What a card shows in 3D, or null; a simulation's is known once its card has loaded.
 *
 * @param ranOnType - The type of the entity a simulation ran on, looked up when its card has no
 *   `entity_type` (an EntityCore older than that field).
 */
export function viewTargetOf({
  type,
  entityId,
  entity,
  ranOnType,
}: ITargetInput & { readonly ranOnType?: string }): IViewTarget | null {
  const base = baseTypeOf(type);
  if (isNil(base)) return null;
  const target = match({ simulated: isNotNil(SIMULATED[base]), ranOn: ranOnOf({ type, entity }) })
    .with({ simulated: false }, () => ({ type: base, entityId }))
    .with({ ranOn: P.nullish }, () => null) // a simulation card still loading
    .with({ ranOn: P.nonNullable }, ({ ranOn }) => ({
      type: ranOn.type ?? ranOnType,
      entityId: ranOn.entityId,
    }))
    .exhaustive();
  return isNotNil(target?.type) && Object.hasOwn(VIEWERS, target.type)
    ? { type: target.type, entityId: target.entityId }
    : null;
}

/**
 * viewTargetOf, with the type of a simulation's entity looked up when its card lacks it.
 *
 * - The lookup is the workflows page's (GET /entity/<id>, same query key), so the two share one
 *   cached answer, and it runs once per entity (staleTime Infinity: an entity never changes type).
 * - It runs only for a simulation card with no `entity_type`. Once EntityCore sends that field,
 *   no card makes this request.
 */
export function useViewTarget(
  input: ITargetInput & { readonly project: WorkspaceContext }
): IViewTarget | null {
  const ranOn = ranOnOf(input);
  const unnamed = isNotNil(ranOn) && isNil(ranOn.type) ? ranOn.entityId : null;
  const looked = useQuery({
    queryKey: keyBuilder.entity({ id: unnamed ?? '', context: input.project }),
    queryFn: () => getEntity({ id: unnamed ?? '', context: input.project }),
    select: (found) => found.type,
    enabled: isNotNil(unnamed),
    staleTime: Number.POSITIVE_INFINITY,
  });
  return viewTargetOf({ ...input, ranOnType: looked.data });
}

/**
 * The type a card's spike replay reads, or null when it has none: a campaign of any kind, or
 * one simulation. Offered beside its 3D view only, so a run with nothing to draw (ion channels)
 * gets neither.
 */
export function replayTypeOf(type: string): string | null {
  const base = baseTypeOf(type);
  return base === EntityTypeDict.SimulationCampaign || base === EntityTypeDict.Simulation
    ? base
    : null;
}

/** A simulation card's spike replay; it loads on first use, like the 3D viewers. */
export const SimulationReplay = lazy(
  () => import('@/features/logbook/editor/blocks/viewer-3d/simulation-replay')
);

export function Viewer3d({ target, project }: { target: IViewTarget; project: WorkspaceContext }) {
  const Viewer = VIEWERS[target.type];
  return isNil(Viewer) ? null : <Viewer entityId={target.entityId} project={project} />;
}
