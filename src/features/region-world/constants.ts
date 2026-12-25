import { WorkflowActivityDictValue } from '@/constants';

export const Place = { Region: 'this region', WholeBrain: 'the whole brain' } as const;

export const RECORDS_SHOWN = 6;

export const POINTED_FOR_MS = 250;

export const CARD =
  'rounded-2xl border border-neutral-2 bg-white text-primary-9 hover:border-primary-4 hover:bg-white hover:text-primary-9 focus-visible:ring-(--brain-accent)/60';

export const START_ACTIVITIES = [
  WorkflowActivityDictValue.simulate,
  WorkflowActivityDictValue.build,
  WorkflowActivityDictValue.extract,
  WorkflowActivityDictValue.process,
] as const;
