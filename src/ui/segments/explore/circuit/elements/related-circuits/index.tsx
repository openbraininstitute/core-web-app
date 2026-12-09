'use client';

import { LoadingOutlined } from '@ant-design/icons';
import { useParams } from 'next/navigation';

import { type TViewVariant, ViewVariant } from '@/constants';
import Tabs, { Tab } from '@/ui/molecules/tabbed-page';
import { Derived } from '@/ui/segments/explore/circuit/elements/related-circuits/derived';
import { DerivedFrom } from '@/ui/segments/explore/circuit/elements/related-circuits/derived-from';
import { Parent } from '@/ui/segments/explore/circuit/elements/related-circuits/parent';
import { Root } from '@/ui/segments/explore/circuit/elements/related-circuits/root';
import { Subcircuits } from '@/ui/segments/explore/circuit/elements/related-circuits/subcircuits';
import { WithMiniDetailView } from '@/ui/segments/explore/circuit/elements/related-circuits/with-mini-detail-view';
import { useHierarchyAllLevels } from '@/ui/segments/explore/circuit/use-hierarchy';
import { cn } from '@/utils/css-class';

import type { ICircuit } from '@/api/entitycore/types/entities/circuit';
import type { WorkspaceContext } from '@/types/common';

type Props = {
  circuit: ICircuit;
  variant?: TViewVariant;
};

export function RelatedCircuits({ circuit, variant = ViewVariant.Light }: Props) {
  const { virtualLabId, projectId } = useParams<WorkspaceContext>();

  const { isLoading, derived, derivedFrom, parent, subCircuits } = useHierarchyAllLevels({
    entityId: circuit.id,
    projectId,
    virtualLabId,
  });

  if (isLoading) {
    return (
      <div className="flex w-full items-center justify-center py-10">
        <LoadingOutlined
          className={cn(variant === ViewVariant.Default ? 'text-white' : 'text-primary-7')}
        />
      </div>
    );
  }

  return (
    <div className={cn({ 'mt-5': variant !== ViewVariant.Default })}>
      <Tabs defaultMessage="No related circuits found" variant={variant} exposeSelection>
        <Tab
          label="Root circuit"
          testId="related-circuits-tab-root"
          visible={Boolean(circuit.root_circuit_id)}
        >
          <WithMiniDetailView>
            <Root circuit={circuit} />
          </WithMiniDetailView>
        </Tab>
        <Tab
          label="Parent circuit"
          testId="related-circuits-tab-parent"
          visible={Boolean(circuit.root_circuit_id)}
        >
          <WithMiniDetailView>
            <Parent data={parent} />
          </WithMiniDetailView>
        </Tab>
        <Tab label="Subcircuits" visible={Boolean(subCircuits?.at(0)?.sub_circuits?.length)}>
          <WithMiniDetailView>
            <Subcircuits data={subCircuits} />
          </WithMiniDetailView>
        </Tab>
        <Tab label="Derived from" visible={derivedFrom.length > 0}>
          <WithMiniDetailView>
            <DerivedFrom groups={derivedFrom} />
          </WithMiniDetailView>
        </Tab>
        <Tab label="Derived circuits" visible={derived.length > 0}>
          <WithMiniDetailView>
            <Derived groups={derived} />
          </WithMiniDetailView>
        </Tab>
      </Tabs>
    </div>
  );
}
