import { Suspense } from 'react';

import { FirstSpeciesMode } from '@/features/brain-region-hierarchy/components/first-species-mode';
import { BrainRegionUrlBoundary } from '@/features/brain-region-hierarchy/components/url-boundary';
import { BrainRegionUrlBoundaryMode } from '@/features/brain-region-hierarchy/constants';
import { regionQueries } from '@/features/brain-region-hierarchy/queries';
import { FirstQueries } from '@/query-provider/first-data';
import { DataListStateSnapshotLifecycleManager } from '@/ui/segments/data-table/elements/data-lifecycle-manager';

import type { ReactNode } from 'react';
import type { WorkspaceContext } from '@/types/common';

export default function DataLayout({
  children,
}: { params: Promise<WorkspaceContext> } & {
  children: ReactNode;
}) {
  return (
    <>
      <Suspense fallback={null}>
        <FirstQueries queries={regionQueries()} />
      </Suspense>
      <FirstSpeciesMode>
        <BrainRegionUrlBoundary mode={BrainRegionUrlBoundaryMode.Sync}>
          <DataListStateSnapshotLifecycleManager>{children}</DataListStateSnapshotLifecycleManager>
        </BrainRegionUrlBoundary>
      </FirstSpeciesMode>
    </>
  );
}
