import { ActivityStatus } from '@/api/entitycore/types/shared/activity';

export const ActivityStatusColorMap = {
  [ActivityStatus.CREATED]: '#1890ff',
  [ActivityStatus.PENDING]: '#fa8c16',
  [ActivityStatus.RUNNING]: '#389e0d',
  [ActivityStatus.ERROR]: '#f5222d',
  [ActivityStatus.CANCELLED]: '#f5222d',
  [ActivityStatus.DONE]: '#002766',
};

export const NAMED_TUPLE_TYPE = 'NamedTuple';

/** obi-one's `NamedTuple.name` default; a neuron ID list reads it as no name. */
export const DEFAULT_NAMED_TUPLE_NAME = 'Default name';

/** Past this many ID lists, each list shows as one line that opens on click. */
export const NEURON_ID_LISTS_COLLAPSE_AFTER = 5;
