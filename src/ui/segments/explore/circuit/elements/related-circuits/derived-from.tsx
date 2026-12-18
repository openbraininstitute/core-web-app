'use client';

import { getCircuitDerivationLabel } from '@/api/entitycore/types/entities/derivation';
import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { ArrowReturnRight } from '@/components/icons/ArrowReturnRight';
import { EntityCoreFields } from '@/entity-configuration/definitions/fields-defs/enums';
import { CircuitRecursiveGrid } from '@/ui/segments/explore/circuit/elements/circuit-recursive-grid';
import { RELATED_CIRCUIT_COLUMNS } from '@/ui/segments/explore/circuit/elements/related-circuits/columns';
import { selectRelatedCircuit } from '@/ui/segments/explore/circuit/elements/related-circuits/select-circuit';

import type { DerivedFromGroup } from '@/ui/segments/explore/circuit/use-hierarchy';

type Props = {
  group: DerivedFromGroup | undefined;
};

export function DerivedFrom({ group }: Props) {
  if (!group) return null;

  return (
    <div className="flex flex-col gap-2">
      <div className="ml-2 flex flex-row items-center gap-2">
        <ArrowReturnRight className="text-neutral-3 text-3xl" />
        <div className="text-neutral-3 text-lg font-semibold uppercase">
          {getCircuitDerivationLabel(group.derivationType)}
        </div>
      </div>
      <CircuitRecursiveGrid
        testId="related-circuits-grid"
        gridId={`derived-from-${group.derivationType}`}
        simpleColumns={RELATED_CIRCUIT_COLUMNS}
        expandColumnId={EntityCoreFields.CircuitSubCircuit}
        dataType={ExtendedEntitiesTypeDict.Circuit}
        circuits={[group.circuit]}
        onCellClick={selectRelatedCircuit}
      />
    </div>
  );
}
