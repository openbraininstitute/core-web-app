import type { TEntityTypeDict } from '@/api/entitycore/types/entity-type';
import type {
  EntityCoreIdentifiable,
  EntityCoreOwnership,
} from '@/api/entitycore/types/shared/global';

export interface ISingleNeuronSimulationBase extends EntityCoreIdentifiable, EntityCoreOwnership {
  name: string;
  description: string;
  seed: number;
  injection_location: Array<string>;
  recording_location: Array<string>;
}

export interface ISimulationBase extends EntityCoreIdentifiable, EntityCoreOwnership {
  name: string;
  description: string;
  simulation_campaign_id: string;
  entity_id: string;
  /** The type of the simulated entity (circuit, memodel...); older EntityCore leaves it out. */
  entity_type?: TEntityTypeDict;
  scan_parameters: {
    [key: string]: any;
  };
}
