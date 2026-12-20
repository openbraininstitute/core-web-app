import type { TDeletePlanInput } from '@/features/entity-delete/types';

const prefix = 'entity-delete';

export const keyBuilderEntityDelete = {
  plan: ({ extendedType, id, virtualLabId, projectId }: TDeletePlanInput) =>
    [prefix, 'plan', { extendedType, id, virtualLabId, projectId }] as const,
};
