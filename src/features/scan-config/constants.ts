import { ActivityStatus } from '@/api/entitycore/types/shared/activity';

export const ActivityStatusColorMap = {
  [ActivityStatus.CREATED]: '#1890ff',
  [ActivityStatus.PENDING]: '#fa8c16',
  [ActivityStatus.RUNNING]: '#389e0d',
  [ActivityStatus.ERROR]: '#f5222d',
  [ActivityStatus.CANCELLED]: '#f5222d',
  [ActivityStatus.DONE]: '#002766',
};

/** Heading over the block types that name no `block_type_group`, when others do. */
export const OTHER_BLOCK_TYPE_GROUP = 'Other';
