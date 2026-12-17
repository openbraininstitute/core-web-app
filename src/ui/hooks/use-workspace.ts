'use client';

import { useParams } from 'next/navigation';
import { createContext, useContext, useMemo } from 'react';

import type { WorkspaceContext } from '@/types/common';

/** The project layout's own ids, which a hidden project keeps while `useParams()` follows the visible page. */
export const PinnedWorkspace = createContext<WorkspaceContext | null>(null);

export function useWorkspace(): WorkspaceContext {
  const pinned = useContext(PinnedWorkspace);
  const { virtualLabId, projectId } = useParams<WorkspaceContext>();
  return useMemo(() => pinned ?? { virtualLabId, projectId }, [pinned, virtualLabId, projectId]);
}

export default useWorkspace;
