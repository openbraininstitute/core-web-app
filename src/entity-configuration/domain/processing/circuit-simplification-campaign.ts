import { TaskConfigType } from '@/api/entitycore/types/entities/task-config';
import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { EntityTypeGroup } from '@/entity-configuration/domain/group';
import { defineTaskConfigCampaign } from '@/entity-configuration/domain/model/task-config-campaign';
import { EntitySlug } from '@/entity-configuration/domain/slug';
import { circuitSimplificationFlag } from '@/features/feature-flags/flags';

export const CircuitSimplificationCampaign = defineTaskConfigCampaign({
  title: 'Circuit simplification campaign',
  extendedType: ExtendedEntitiesTypeDict.CircuitSimplificationCampaign,
  group: EntityTypeGroup.Processing,
  requiredFeatures: [circuitSimplificationFlag.key],
  slug: EntitySlug.CircuitSimplification,
  campaignConfigType: TaskConfigType.CircuitSimplificationCampaign,
  campaignName: 'circuit simplification',
});
