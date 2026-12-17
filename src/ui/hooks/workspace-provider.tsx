'use client';

import { useParams } from 'next/navigation';
import { useState } from 'react';

import { PinnedWorkspace } from '@/ui/hooks/use-workspace';

import type { ReactNode } from 'react';
import type { WorkspaceContext } from '@/types/common';

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const params = useParams<WorkspaceContext>();
  const [workspace] = useState<WorkspaceContext>(() => ({
    virtualLabId: params.virtualLabId,
    projectId: params.projectId,
  }));
  return <PinnedWorkspace value={workspace}>{children}</PinnedWorkspace>;
}
