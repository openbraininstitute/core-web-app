import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';

export const LeftMenuUnsupportedEntityTypes = [
  ExtendedEntitiesTypeDict.MemodelCircuitSimulation,
  ExtendedEntitiesTypeDict.MicrocircuitSimulation,
  ExtendedEntitiesTypeDict.PairedNeuronCircuitSimulation,
  ExtendedEntitiesTypeDict.SingleNeuronCircuitSimulation,
  ExtendedEntitiesTypeDict.SmallMicrocircuitSimulation,
  ExtendedEntitiesTypeDict.CircuitExtractionCampaign,
  ExtendedEntitiesTypeDict.CircuitSimplificationCampaign,
  ExtendedEntitiesTypeDict.EFeatureExtractionCampaign,
  ExtendedEntitiesTypeDict.IonChannelModelingCampaign,
  ExtendedEntitiesTypeDict.IonChannelBuildCampaign,
  ExtendedEntitiesTypeDict.MEModelBuildCampaign,
  ExtendedEntitiesTypeDict.IonChannelModelSimulation,
  ExtendedEntitiesTypeDict.EmSynapseMappingCampaign,
  ExtendedEntitiesTypeDict.CircuitSynapticPhysiologyCampaign,
  ExtendedEntitiesTypeDict.SkeletonizationCampaign,
  ExtendedEntitiesTypeDict.RegionCircuitSimulation,
  ExtendedEntitiesTypeDict.WholeBrainCircuitSimulation,
  ExtendedEntitiesTypeDict.EModelOptimizationCampaign,
  ExtendedEntitiesTypeDict.EModelValidationCampaign,
] as const;
