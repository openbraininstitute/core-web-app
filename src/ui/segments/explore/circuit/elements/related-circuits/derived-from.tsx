'use client';

import { getCircuitDerivationLabel } from '@/api/entitycore/types/entities/derivation';
import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { type TViewVariant, ViewVariant } from '@/constants';
import { EntityCoreFields } from '@/entity-configuration/definitions/fields-defs/enums';
import { CircuitRecursiveGrid } from '@/ui/segments/explore/circuit/elements/circuit-recursive-grid';
import { RELATED_CIRCUIT_COLUMNS } from '@/ui/segments/explore/circuit/elements/related-circuits/columns';
import { selectRelatedCircuit } from '@/ui/segments/explore/circuit/elements/related-circuits/select-circuit';
import { cn } from '@/utils/css-class';

import type { IDerivedFromGroup } from '@/ui/segments/explore/circuit/helpers';

type Props = {
  group: IDerivedFromGroup | undefined;
  variant: TViewVariant;
};

export function DerivedFrom({ group, variant }: Props) {
  if (!group) return null;

  return (
    <div className="flex flex-col gap-3">
      <p
        className={cn(
          'text-sm font-semibold tracking-wide uppercase',
          variant === ViewVariant.Default ? 'text-primary-2' : 'text-neutral-4'
        )}
      >
        {getCircuitDerivationLabel(group.derivationType)} from
      </p>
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
