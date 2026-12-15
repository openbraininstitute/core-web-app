import type { TCircuitScaleDictionary } from '@/api/entitycore/types/entities/circuit';
import type { TTaskConfigType } from '@/api/entitycore/types/entities/task-config';
import type { TEntityTypeDict } from '@/api/entitycore/types/entity-type';
import type { TActivityStatus } from '@/api/entitycore/types/shared/activity';
import type {
  EntityAuthorization,
  EntityCoreIdentifiable,
  EntityCoreOwnership,
  IEntityLifecycleStatus,
  Timestamps,
} from '@/api/entitycore/types/shared/global';
import type {
  IdFilter,
  IlikeSearchFilter,
  NameFilter,
  OwnershipFilter,
  PaginationFilter,
  TimestampsFilter,
} from '@/api/entitycore/types/shared/request';

/** The workflow types `/entity/workflow-run` lists (entitycore `WorkflowType`). */
export const WorkflowType = {
  IonChannelModelingCampaign: 'ion_channel_modeling__campaign',
  MEModelBuildCampaign: 'memodel_build__campaign',
  CircuitSingleBuildCampaign: 'circuit_single_build__campaign',
  EmSynapseMappingCampaign: 'em_synapse_mapping__campaign',
  ExtracellularRecordingWeightsCalculationCampaign:
    'extracellular_recording_weights_calculation__campaign',
  CircuitSynapticPhysiologyAssignmentCampaign: 'circuit_synaptic_physiology_assignment__campaign',
  CircuitExtractionCampaign: 'circuit_extraction__campaign',
  EFeatureExtractionCampaign: 'efeature_extraction__campaign',
  CircuitSimplificationCampaign: 'circuit_simplification__campaign',
  SkeletonizationCampaign: 'skeletonization__campaign',
  EModelOptimizationCampaign: 'emodel_optimization__campaign',
  OptimizedEModelAnalysisValidationCampaign: 'optimized_emodel_analysis_validation__campaign',
  SimulationCampaignIonChannelModel: 'simulation_campaign__ion_channel_model',
  SimulationCampaignMEModel: 'simulation_campaign__memodel',
  SimulationCampaignCircuitSingle: 'simulation_campaign__circuit__single',
  SimulationCampaignCircuitPair: 'simulation_campaign__circuit__pair',
  SimulationCampaignCircuitSmall: 'simulation_campaign__circuit__small',
  SimulationCampaignCircuitMicrocircuit: 'simulation_campaign__circuit__microcircuit',
  SimulationCampaignCircuitRegion: 'simulation_campaign__circuit__region',
  SimulationCampaignCircuitWholeBrain: 'simulation_campaign__circuit__whole_brain',
} as const;

export type TWorkflowType = (typeof WorkflowType)[keyof typeof WorkflowType];

/** A row of `/entity/workflow-run`: a task config campaign or a simulation campaign. */
export interface IWorkflowRun
  extends Pick<EntityCoreIdentifiable, 'id'>,
    Timestamps,
    EntityAuthorization,
    EntityCoreOwnership,
    IEntityLifecycleStatus {
  type: TEntityTypeDict;
  workflow_type: TWorkflowType;
  task_config_type: TTaskConfigType | null;
  simulated_entity_type: TEntityTypeDict | null;
  scale: TCircuitScaleDictionary | null;
  name: string;
  description: string;
  /** children (child configs or simulations) by status of their latest execution */
  execution_status_counts: Partial<Record<TActivityStatus, number>>;
}

export interface IWorkflowRunFilter
  extends Partial<PaginationFilter>,
    Partial<NameFilter>,
    Partial<TimestampsFilter>,
    Partial<IlikeSearchFilter>,
    IdFilter,
    OwnershipFilter {
  workflow_type?: TWorkflowType;
  workflow_type__in?: TWorkflowType[];
  lifecycle_status?: string;
  lifecycle_status__in?: string[];
  authorized_project_id?: string;
  authorized_public?: boolean;
}
