import { authApiClient } from '@/api/api-client';
import { config } from '@/config';

import type { IPersonFilter } from '@/api/entitycore/types/entities/agent';
import type { IPerson } from '@/api/entitycore/types/shared/global';
import type { EntityCoreResponse } from '@/api/entitycore/types/shared/response';

const baseUri = '/person';
/**
 * Retrieves a list of people from the EntityCoreAPI.

 * @returns {Promise<EntityCoreResponse<IPerson>>} A promise that resolves to the list of people (contributors)
 */
export async function getPersons({ filters }: { filters: Partial<IPersonFilter> }) {
  const api = await authApiClient(config.ENTITY_CORE_URL);
  return await api.get<EntityCoreResponse<IPerson>>(baseUri, {
    queryParams: {
      ...filters,
    },
  });
}

/** Returns the user's own person, which EntityCore creates if it is missing. */
export async function getOrCreateOwnPerson() {
  const api = await authApiClient(config.ENTITY_CORE_URL);
  return await api.post<IPerson>(`${baseUri}/me`);
}

/**
 * Retrieves one person from the EntityCoreAPI.

 * @returns {Promise<IPerson>} A promise that resolves to the single person
 */
export async function getPerson({ id }: { id: string }) {
  const api = await authApiClient(config.ENTITY_CORE_URL);
  return await api.get<IPerson>(`${baseUri}/${id}`);
}
