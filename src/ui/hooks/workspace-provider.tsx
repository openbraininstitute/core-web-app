'use client';

import { useMemo } from 'react';

import { PinnedWorkspace } from '@/ui/hooks/use-workspace';

import type { ReactNode } from 'react';
import type { WorkspaceContext } from '@/types/common';

export function WorkspaceProvider({
  virtualLabId,
  projectId,
  children,
}: WorkspaceContext & { children: ReactNode }) {
  const workspace = useMemo(() => ({ virtualLabId, projectId }), [virtualLabId, projectId]);
  return <PinnedWorkspace value={workspace}>{children}</PinnedWorkspace>;
}
