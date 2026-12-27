import { useQuery } from '@tanstack/react-query';

import { downloadAssetFile } from '@/api/entitycore/queries/assets/file';
import { morphologyFile } from '@/features/entities/cell-morphology/helpers';
import { keyBuilder } from '@/ui/use-query-keys/data';

import type { ICellMorphology } from '@/api/entitycore/types/entities/cell-morphology';
import type { WorkspaceContext } from '@/types/common';

const decoder = new TextDecoder('utf-8');
// Module-level: react-query runs `select` again whenever its identity changes, and an SWC can be megabytes.
const decodeSwc = (buffer: ArrayBuffer) => decoder.decode(buffer);

export function useCellMorphologySwc({
  morphology,
  ctx,
}: {
  morphology: ICellMorphology;
  ctx?: WorkspaceContext;
}) {
  const file = morphologyFile(morphology, ctx);
  if (!file) {
    throw new Error(`No asset found for the entity ${morphology.id}`);
  }
  const { data, isLoading, error } = useQuery({
    queryKey: keyBuilder.asset({
      assetId: file.id,
      entityId: file.entityId,
      assetType: file.entityType,
      context: ctx,
    }),
    queryFn: () => downloadAssetFile(file),
    select: decodeSwc,
  });

  return {
    error,
    result: data ?? null,
    isLoading,
  };
}
