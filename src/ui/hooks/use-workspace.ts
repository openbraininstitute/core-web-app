'use client';

import { useParams } from 'next/navigation';
import { createContext, useContext, useMemo } from 'react';

import type { WorkspaceContext } from '@/types/common';

// Cache Components keeps a project you left mounted and hidden, and `useParams()` there
// returns the visible page's params. The project layout pins its own ids instead.
export const PinnedWorkspace = createContext<WorkspaceContext | null>(null);

export function useWorkspace(): WorkspaceContext {
  const pinned = useContext(PinnedWorkspace);
  const { virtualLabId, projectId } = useParams<WorkspaceContext>();
  return useMemo(() => pinned ?? { virtualLabId, projectId }, [pinned, virtualLabId, projectId]);
}

export default useWorkspace;
