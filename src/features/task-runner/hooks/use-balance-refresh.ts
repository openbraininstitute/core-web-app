'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { usePrevious } from '@/hooks/hooks';
import { workspaceManagerKeys } from '@/ui/use-query-keys/workspace-manager';

import { isTerminalActivityStatus } from '../status';

import type { QueryClient } from '@tanstack/react-query';
import type { TActivityStatus } from '@/api/entitycore/types/entities/task-activity';
import type { WorkspaceContext } from '@/types/common';

/** Refetches the lab and project balances. */
export function invalidateProjectBalance({
  queryClient,
  context,
}: {
  queryClient: QueryClient;
  context: WorkspaceContext;
}) {
  const { virtualLabId, projectId } = context;
  return Promise.all([
    queryClient.invalidateQueries(
      { queryKey: workspaceManagerKeys.labBalance(virtualLabId) },
      { cancelRefetch: false }
    ),
    queryClient.invalidateQueries(
      { queryKey: workspaceManagerKeys.projectBalance({ virtualLabId, projectId }) },
      { cancelRefetch: false }
    ),
  ]);
}

/**
 * Refetches the project balance once when a task transitions in-session from a non-terminal
 * status into a terminal one (DONE releases the reservation into a charge; ERROR/CANCELLED
 * return it to the balance). Does not fire when a status first loads already terminal, so
 * revisiting a page of finished tasks doesn't trigger refetches.
 */
export function useBalanceRefreshOnTaskCompletion({
  status,
  context,
}: {
  status: TActivityStatus | undefined;
  context: WorkspaceContext;
}) {
  const queryClient = useQueryClient();
  const prevStatus = usePrevious(status);

  useEffect(() => {
    const wasActive = prevStatus !== undefined && !isTerminalActivityStatus(prevStatus);
    if (wasActive && status && isTerminalActivityStatus(status)) {
      invalidateProjectBalance({ queryClient, context });
    }
  }, [prevStatus, status, context, queryClient]);
}
