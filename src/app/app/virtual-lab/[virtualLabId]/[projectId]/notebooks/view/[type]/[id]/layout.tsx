import { NotebookViewLayout } from '@/features/notebooks/components/notebook-view-layout';

import type { ReactNode } from 'react';
import type { WorkspaceContext } from '@/types/common';

export default async function Layout({
  children,
  params,
}: {
  params: Promise<WorkspaceContext & { type: string; id: string }>;
} & {
  children: ReactNode;
}) {
  const { virtualLabId, projectId, type, id } = await params;

  return (
    <NotebookViewLayout context={{ virtualLabId, projectId }} type={type} id={id}>
      {children}
    </NotebookViewLayout>
  );
}
