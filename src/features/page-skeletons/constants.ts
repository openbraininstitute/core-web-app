import { kebabCase } from 'es-toolkit/compat';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';

export const LIGHT_VIEW_PATHS = [
  ExtendedEntitiesTypeDict.SingleNeuronSimulation,
  ExtendedEntitiesTypeDict.SingleNeuronSynaptomeSimulation,
  ExtendedEntitiesTypeDict.EModelValidationResult,
  ExtendedEntitiesTypeDict.SimulationCampaign,
  ExtendedEntitiesTypeDict.BuildSynaptomeCampaign,
  ExtendedEntitiesTypeDict.ExtracellularRecordingArrayCampaign,
].map(kebabCase);

export const LEGACY_PANELS_PATHS = [
  ExtendedEntitiesTypeDict.Memodel,
  ExtendedEntitiesTypeDict.SingleNeuronSynaptome,
].map(kebabCase);

export const DATASET_STEP_PATH = kebabCase(ExtendedEntitiesTypeDict.EmSynapseMappingCampaign);
