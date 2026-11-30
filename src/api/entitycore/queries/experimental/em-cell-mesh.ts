import z from 'zod';

import {
  EMCellMeshGenerationMethodDictionary,
  EMCellMeshTypeDictionary,
} from '@/api/entitycore/types/entities/em-cell-mesh';
import { entityCoreApi, getEntityCoreContext } from '@/api/entitycore/utils';
import { valuesToEnumTuple } from '@/utils/array';

import type {
  IEMCellMesh,
  IEmCellMeshQueryFilters,
} from '@/api/entitycore/types/entities/em-cell-mesh';
import type { TMeasurableEntityExpandParam } from '@/api/entitycore/types/shared/expand';
import type { EntityCoreResponse } from '@/api/entitycore/types/shared/response';
import type { WorkspaceContext } from '@/types/common';

const baseUri = '/em-cell-mesh';
/**
 * Retrieves a list of EM cell meshes from the EntityCoreAPI.
 *
 * @param {Object} options - The options object
 * @param {CellMorphologyFilter} [options.filters] - Optional filters to apply to the query
 * @returns {Promise<EntityCoreResponse<ICellMorphology>>} A promise that resolves to the list of EM cell meshes
 */
export async function getEmCellMeshes({
  withFacets,
  filters,
  context,
  expand,
}: {
  withFacets?: boolean;
  filters?: IEmCellMeshQueryFilters;
  context?: WorkspaceContext | null;
  expand?: ReadonlyArray<TMeasurableEntityExpandParam>;
}) {
  const api = await entityCoreApi();
  return await api.get<EntityCoreResponse<IEMCellMesh>>(baseUri, {
    queryParams: {
      expand,
      ...filters,
      with_facets: withFacets,
    },
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      ...getEntityCoreContext(context).headers,
    },
  });
}

/**
 * Retrieves a specific EM cell mesh by its ID from the EntityCoreAPI.
 *
 * @param {Object} params - The parameters object
 * @param {string} params.id - The unique identifier of the EM cell mesh to retrieve
 * @returns {Promise<IEMCellMesh>} A promise that resolves to the requested EM cell mesh
 */
export async function getEmCellMesh({
  id,
  context,
  expand,
}: {
  id: string;
  context?: WorkspaceContext | null;
  expand?: ReadonlyArray<TMeasurableEntityExpandParam>;
}) {
  const api = await entityCoreApi();
  return await api.get<IEMCellMesh>(`${baseUri}/${id}`, {
    queryParams: { expand },
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      ...getEntityCoreContext(context).headers,
    },
  });
}

///

const EMCellMeshSchema = z.object({
  name: z
    .string({ error: 'Cell mesh name is required' })
    .nonempty({ error: 'Cell mesh name is required' }),
  description: z
    .string({ error: 'Cell mesh description is required' })
    .nonempty({ error: 'Cell mesh description is required' }),
  brain_region_id: z.uuid({ error: 'Brain region is required' }),
  subject_id: z.uuid({ error: 'Subject is required' }),
  license_id: z.uuid({ error: 'License is required' }),
  experiment_date: z.string().nullish(),
  contact_email: z.string().nullish(),
  published_in: z.string().nullish(),
  notice_text: z.string().nullish(),
  em_dense_reconstruction_dataset_id: z.uuid({ error: 'Dataset is required' }),
  release_version: z.number().int(),
  dense_reconstruction_cell_id: z.string().regex(/^\d+$/),
  generation_method: z.enum(valuesToEnumTuple(EMCellMeshGenerationMethodDictionary)),
  level_of_detail: z.number().int(),
  generation_parameters: z.record(z.string(), z.unknown()).nullish(),
  mesh_type: z.enum(valuesToEnumTuple(EMCellMeshTypeDictionary)),
});

export type TEMCellMeshCreate = z.infer<typeof EMCellMeshSchema>;

/**
 * Creates a new cell morphology
 * @param param0
 * @returns A promise that resolves to the created cell morphology
 */
export async function createEMCellMesh({
  context,
  payload,
}: {
  context?: WorkspaceContext | null;
  payload: TEMCellMeshCreate;
}) {
  const api = await entityCoreApi();
  return await api.post<IEMCellMesh>(baseUri, {
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      ...getEntityCoreContext(context).headers,
    },
    body: payload,
  });
}
