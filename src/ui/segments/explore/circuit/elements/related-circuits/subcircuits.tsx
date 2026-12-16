import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { EntityCoreFields } from '@/entity-configuration/definitions/fields-defs/enums';
import { CircuitRecursiveGrid } from '@/ui/segments/explore/circuit/elements/circuit-recursive-grid';
import { RELATED_CIRCUIT_COLUMNS } from '@/ui/segments/explore/circuit/elements/related-circuits/columns';
import { selectRelatedCircuit } from '@/ui/segments/explore/circuit/elements/related-circuits/select-circuit';

import type { HierarchyOutputNode } from '@/ui/segments/explore/circuit/helpers';

type Props = {
  data: HierarchyOutputNode[] | undefined;
};

export function Subcircuits({ data }: Props) {
  return (
    <CircuitRecursiveGrid
      simpleColumns={RELATED_CIRCUIT_COLUMNS}
      expandColumnId={EntityCoreFields.CircuitSubCircuit}
      dataType={ExtendedEntitiesTypeDict.Circuit}
      circuits={data}
      onCellClick={selectRelatedCircuit}
    />
  );
}
