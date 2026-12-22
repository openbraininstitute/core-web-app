import { expect, test } from 'vitest';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { coreTypeOf, routeOfType } from '@/features/logbook/api/entities';
import { replayTypeOf, viewTargetOf } from '@/features/logbook/editor/blocks/viewers-3d';

import type { IEntity } from '@/features/logbook/types';

const ID = 'e-1';
const targetOf = (type: string, entity?: Partial<IEntity>) =>
  viewTargetOf({
    type,
    entityId: ID,
    entity: entity === undefined ? undefined : { id: ID, name: 'x', ...entity },
  });

test('reconstructed and synthesized morphologies both offer the 3D view', () => {
  expect(targetOf('morphology')).toEqual({ type: 'cell_morphology', entityId: ID });
  expect(targetOf('synthesized_cell_morphology')).toEqual({
    type: 'cell_morphology',
    entityId: ID,
  });
  expect(targetOf('emodel')).toBeNull();
});

test.each([
  [ExtendedEntitiesTypeDict.EMCellMesh, 'em_cell_mesh'],
  [ExtendedEntitiesTypeDict.Memodel, 'memodel'],
  [ExtendedEntitiesTypeDict.MemodelCircuit, 'memodel'],
  [ExtendedEntitiesTypeDict.UniversalCellMorphology, 'cell_morphology'],
  ['circuit', 'circuit'],
  [ExtendedEntitiesTypeDict.SingleNeuronCircuit, 'circuit'],
  [ExtendedEntitiesTypeDict.PairedNeuronCircuit, 'circuit'],
  [ExtendedEntitiesTypeDict.SmallMicrocircuit, 'circuit'],
  [ExtendedEntitiesTypeDict.Microcircuit, 'circuit'],
  [ExtendedEntitiesTypeDict.WholeBrain, 'circuit'],
])('a %s card opens the %s viewer, as on the workflows page', (type, viewer) => {
  expect(targetOf(type)).toEqual({ type: viewer, entityId: ID });
});

test('a brain region card stays a brain region, not the region circuit of the same name', () => {
  expect(coreTypeOf('brain_region')).toBeNull();
  expect(targetOf('brain_region')).toBeNull();
});

test('a recording array card offers its electrodes in 3D, as its Data page does, with no flag', () => {
  expect(targetOf(ExtendedEntitiesTypeDict.SimulatableExtracellularRecordingArray)).not.toBeNull();
});

test.each([
  ['simulation', 'simulation'],
  ['simulation_result', 'simulation-result'],
])('a %s card is read from the EntityCore route of its own type', (type, route) => {
  expect(routeOfType(type)).toBe(route);
  expect(coreTypeOf(type)).toBeNull();
});

test.each([
  ['simulation', 'circuit', 'circuit'],
  [ExtendedEntitiesTypeDict.SimulationCampaign, 'memodel', 'memodel'],
  [ExtendedEntitiesTypeDict.MicrocircuitSimulation, 'circuit', 'circuit'],
  [ExtendedEntitiesTypeDict.WholeBrainCircuitSimulation, 'circuit', 'circuit'],
  [ExtendedEntitiesTypeDict.MemodelCircuitSimulation, 'memodel', 'memodel'],
])('a %s card on a %s opens the %s viewer on it', (type, entityType, viewer) => {
  expect(targetOf(type, { entity_type: entityType, entity_id: 'm-9' })).toEqual({
    type: viewer,
    entityId: 'm-9',
  });
});

test.each([
  ['circuit', { type: 'circuit', entityId: 'c-1' }],
  ['memodel', { type: 'memodel', entityId: 'c-1' }],
  ['ion_channel_model', null],
])('a simulation from an EntityCore with no entity_type opens what its entity is looked up as (%s)', (ranOnType, target) => {
  expect(
    viewTargetOf({
      type: 'simulation',
      entityId: ID,
      entity: { id: ID, name: 'x', entity_id: 'c-1' },
      ranOnType,
    })
  ).toEqual(target);
});

test('a single-neuron simulation card opens the ME-model it ran on', () => {
  expect(
    targetOf(ExtendedEntitiesTypeDict.SingleNeuronSimulation, { me_model: { id: 'm-1' } })
  ).toEqual({ type: 'memodel', entityId: 'm-1' });
});

test.each([
  [
    'an ion channel model campaign',
    ExtendedEntitiesTypeDict.IonChannelModelSimulation,
    { entity_type: 'ion_channel_model', entity_id: 'i-1' },
  ],
  ['a simulation still loading', 'simulation', undefined],
  [
    'a simulation from an EntityCore with no entity_type, before the lookup',
    'simulation',
    { entity_id: 'c-1' },
  ],
  ['a simulation result', 'simulation_result', {}],
])('%s has no 3D view', (_, type, entity) => {
  expect(targetOf(type, entity)).toBeNull();
});

test.each([
  [ExtendedEntitiesTypeDict.SimulationCampaign, 'simulation_campaign'],
  [ExtendedEntitiesTypeDict.MicrocircuitSimulation, 'simulation_campaign'],
  ['simulation', 'simulation'],
  [ExtendedEntitiesTypeDict.SingleNeuronSimulation, null],
  ['simulation_result', null],
  ['circuit', null],
])('a %s card offers a spike replay of %s', (type, replay) => {
  expect(replayTypeOf(type)).toBe(replay);
});
