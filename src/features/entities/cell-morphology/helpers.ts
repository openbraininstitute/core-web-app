/**
 * @file Finds the file with the shape of a neuron.
 *
 * A neuron can have the same shape in more than one file format. The 3D viewer reads the SWC one,
 * so this picks that one. It gives null when there is none.
 *
 * @example
 * const file = morphologyFile(morphology);
 * if (file) await downloadAssetFile(file);
 */

import { EntityTypeDict } from '@/api/entitycore/types';

import type { TAssetFile } from '@/api/entitycore/queries/assets/file';
import type { ICellMorphology } from '@/api/entitycore/types/entities/cell-morphology';
import type { WorkspaceContext } from '@/types/common';

/** The SWC file that the viewer draws. */
export function morphologyFile(
  morphology: ICellMorphology,
  ctx?: WorkspaceContext
): TAssetFile | null {
  const asset = morphology.assets?.find((a) => a.content_type === 'application/swc');
  if (!asset) return null;
  return { ctx, entityType: EntityTypeDict.CellMorphology, entityId: morphology.id, id: asset.id };
}
