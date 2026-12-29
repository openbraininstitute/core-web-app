import type { EntitySlugValue } from '@/entity-configuration/domain/slug';

export type SimulationType = Extract<
  EntitySlugValue,
  'single-neuron-simulation' | 'synaptome-simulation'
>;

export interface ApiResponse<T> {
  message: string;
  data: T;
}
