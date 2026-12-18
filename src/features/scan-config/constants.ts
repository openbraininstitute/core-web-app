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

export const NeuronIdListMessage = {
  NoIds: 'Add at least one ID',
  SameName: 'Another list has the same name',
} as const;

export const NEURON_ID_LIST_NAME_HINT = 'Descriptive name of the list of neuron IDs (optional)';
