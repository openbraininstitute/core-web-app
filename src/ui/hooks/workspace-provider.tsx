'use client';

import { useParams } from 'next/navigation';
import { useState } from 'react';

import { isServer } from '@/config';
import { PinnedWorkspace } from '@/ui/hooks/use-workspace';

import type { ReactNode } from 'react';
import type { WorkspaceContext } from '@/types/common';

function PinnedWorkspaceProvider({ children }: { children: ReactNode }) {
  const params = useParams<WorkspaceContext>();
  const [workspace] = useState<WorkspaceContext>(() => ({
    virtualLabId: params.virtualLabId,
    projectId: params.projectId,
  }));
  return <PinnedWorkspace value={workspace}>{children}</PinnedWorkspace>;
}

const PassThrough = ({ children }: { children: ReactNode }) => children;

/**
 * Pins the project's ids in the browser. The server renders once, so its `useWorkspace()` callers
 * read the params themselves: a provider that read them would hold the whole frame out of the static shell.
 */
export const WorkspaceProvider = isServer ? PassThrough : PinnedWorkspaceProvider;
