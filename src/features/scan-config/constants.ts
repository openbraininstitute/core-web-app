import { ActivityStatus } from '@/api/entitycore/types/shared/activity';

export const ActivityStatusColorMap = {
  [ActivityStatus.CREATED]: '#1890ff',
  [ActivityStatus.PENDING]: '#fa8c16',
  [ActivityStatus.RUNNING]: '#389e0d',
  [ActivityStatus.ERROR]: '#f5222d',
  [ActivityStatus.CANCELLED]: '#f5222d',
  [ActivityStatus.DONE]: '#002766',
};

/** Root element of the Build Synaptome form that holds the new synapse groups. */
export const SYNAPSE_GROUPS_BLOCK = 'synapse_groups';

/** Whether the populations of a synaptome input are known; an ME-model has none, so it is ready. */
export const InputPopulationsStatus = {
  Ready: 'ready',
  Loading: 'loading',
  Failed: 'failed',
} as const;

/** Why obi-one would reject a synapse group's name. */
export const SynapseGroupClashKind = {
  /** Its population already exists in the input synaptome. */
  Existing: 'existing',
  /** Another group gets the same population name. */
  Duplicate: 'duplicate',
} as const;
