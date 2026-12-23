import { snakeCase } from 'es-toolkit/compat';
import { useParams } from 'next/navigation';

import { getCircuitDerivationLabel } from '@/api/entitycore/types/entities/derivation';
import { EntityCoreFields } from '@/entity-configuration/definitions/fields-defs/enums';
import { CircuitRecursiveGrid } from '@/ui/segments/explore/circuit/elements/circuit-recursive-grid';
import { RELATED_CIRCUIT_COLUMNS } from '@/ui/segments/explore/circuit/elements/related-circuits/columns';
import { DerivationCaption } from '@/ui/segments/explore/circuit/elements/related-circuits/derivation-caption';
import { selectRelatedCircuit } from '@/ui/segments/explore/circuit/elements/related-circuits/select-circuit';

import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { TViewVariant } from '@/constants';
import type { IDerivedGroup } from '@/ui/segments/explore/circuit/helpers';
import type { KebabCase } from '@/utils/type';

type Props = {
  groups: IDerivedGroup[];
  variant: TViewVariant;
};

export function Derived({ groups, variant }: Props) {
  const { type } = useParams<{ type: KebabCase<TExtendedEntitiesTypeDict> }>();
  const dataType = snakeCase(type) as TExtendedEntitiesTypeDict;

  return (
    <div className="flex flex-col gap-5">
      {groups.map(({ derivationType, circuits }) => (
        <div key={derivationType} className="flex flex-col gap-3">
          <DerivationCaption variant={variant}>
            {getCircuitDerivationLabel(derivationType)} from this circuit
          </DerivationCaption>
          <CircuitRecursiveGrid
            gridId={`derived-${derivationType}`}
            simpleColumns={RELATED_CIRCUIT_COLUMNS}
            expandColumnId={EntityCoreFields.CircuitSubCircuit}
            expandLabel={getCircuitDerivationLabel(derivationType)}
            dataType={dataType}
            circuits={circuits}
            onCellClick={selectRelatedCircuit}
          />
        </div>
      ))}
    </div>
  );
}
