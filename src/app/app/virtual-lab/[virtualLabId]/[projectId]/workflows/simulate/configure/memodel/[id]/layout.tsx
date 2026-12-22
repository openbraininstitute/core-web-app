import { getMEModel } from '@/api/entitycore/queries';
import { getQueryClient, HydrateClient } from '@/query-provider/server';
import { keyBuilder } from '@/ui/use-query-keys/data';

import type { ReactNode } from 'react';
import type { WorkspaceContext } from '@/types/common';

export default async function Layout({
  params,
  children,
}: { params: Promise<WorkspaceContext & { id: string }> } & { children: ReactNode }) {
  const queryClient = await getQueryClient();
  const { virtualLabId, projectId, id } = await params;

  queryClient.prefetchQuery({
    queryKey: keyBuilder.meModel({ virtualLabId, projectId, entityId: id }),
    queryFn: () => getMEModel({ id, context: { virtualLabId, projectId } }),
  });

  return <HydrateClient>{children}</HydrateClient>;
}
