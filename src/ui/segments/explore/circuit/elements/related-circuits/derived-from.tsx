'use client';

import { getCircuitDerivationLabel } from '@/api/entitycore/types/entities/derivation';
import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { EntityCoreFields } from '@/entity-configuration/definitions/fields-defs/enums';
import { CircuitRecursiveGrid } from '@/ui/segments/explore/circuit/elements/circuit-recursive-grid';
import { RELATED_CIRCUIT_COLUMNS } from '@/ui/segments/explore/circuit/elements/related-circuits/columns';
import { DerivationCaption } from '@/ui/segments/explore/circuit/elements/related-circuits/derivation-caption';
import { selectRelatedCircuit } from '@/ui/segments/explore/circuit/elements/related-circuits/select-circuit';

import type { TViewVariant } from '@/constants';
import type { IDerivedFromGroup } from '@/ui/segments/explore/circuit/helpers';

type Props = {
  groups: IDerivedFromGroup[];
  variant: TViewVariant;
};

export function DerivedFrom({ groups, variant }: Props) {
  return (
    <div className="flex flex-col gap-5">
      {groups.map(({ derivationType, circuit }) => (
        <div key={derivationType} className="flex flex-col gap-3">
          <DerivationCaption variant={variant}>
            {getCircuitDerivationLabel(derivationType)} from
          </DerivationCaption>
          <CircuitRecursiveGrid
            testId="related-circuits-grid"
            gridId={`derived-from-${derivationType}`}
            simpleColumns={RELATED_CIRCUIT_COLUMNS}
            expandColumnId={EntityCoreFields.CircuitSubCircuit}
            dataType={ExtendedEntitiesTypeDict.Circuit}
            circuits={[circuit]}
            onCellClick={selectRelatedCircuit}
          />
        </div>
      ))}
    </div>
  );
}
