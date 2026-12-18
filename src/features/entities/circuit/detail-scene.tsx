'use client';

import { ModelPreview } from '@/features/scan-config/components/model-preview';
import { PreviewColumn } from '@/features/scan-config/template/preview-column';
import { StackedSplit } from '@/features/spike-viewer/types';

import type { ICircuit } from '@/api/entitycore/types/entities/circuit';
import type { IEntityViewerFeatures } from '@/entity-configuration/domain/viewer-config';

/** A circuit's 3D view with its nodes table in a pane under it, as a simulation's configuration has them. */
export default function CircuitDetailScene({
  circuit,
  features,
}: {
  circuit: ICircuit;
  features: Partial<IEntityViewerFeatures>;
}) {
  return (
    <div className="h-full bg-neutral-1 pt-3 pr-3">
      <PreviewColumn boxed split={StackedSplit.Isolated}>
        <ModelPreview model={circuit} viewerFeatures={features} />
      </PreviewColumn>
    </div>
  );
}
