import { type ReactNode, Suspense } from 'react';

import { getSingleNeuronSynaptome } from '@/api/entitycore/queries/model/single-neuron-synaptome';
import { getQueryClient, HydrateClient } from '@/query-provider/server';
import { keyBuilder } from '@/ui/use-query-keys/data';

import type { WorkspaceContext } from '@/types/common';

export default async function Layout({
  params,
  children,
}: { params: Promise<WorkspaceContext & { id: string }> } & { children: ReactNode }) {
  const queryClient = await getQueryClient();
  const { virtualLabId, projectId, id } = await params;

  queryClient.prefetchQuery({
    queryKey: keyBuilder.synaptome({ virtualLabId, projectId, entityId: id }),
    queryFn: () => getSingleNeuronSynaptome({ id, context: { virtualLabId, projectId } }),
  });

  return (
    <HydrateClient>
      <Suspense>{children}</Suspense>
    </HydrateClient>
  );
}
