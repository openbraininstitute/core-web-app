import { WorkflowActivityDictValue } from '@/constants';

export const RECORDS_SHOWN = 6;

export const START_ACTIVITIES = [
  WorkflowActivityDictValue.simulate,
  WorkflowActivityDictValue.build,
  WorkflowActivityDictValue.extract,
  WorkflowActivityDictValue.process,
] as const;
