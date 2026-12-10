'use client';

import { useEffect } from 'react';

import { useWorkspaceClient } from '@/api/workspace-manager/hooks';
import { evictBalances } from '@/features/payments/cache';
import { usePrevious } from '@/hooks/hooks';

import { isTerminalActivityStatus } from '../status';

import type { TActivityStatus } from '@/api/entitycore/types/entities/task-activity';
import type { TWorkspaceClient } from '@/api/workspace-manager/types';
import type { WorkspaceContext } from '@/types/common';

export function invalidateProjectBalance({
  client,
  context,
}: {
  client: TWorkspaceClient;
  context: WorkspaceContext;
}) {
  evictBalances(client.cache, {
    virtualLabUuid: context.virtualLabId,
    projectUuids: [context.projectId],
  });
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
  const client = useWorkspaceClient();
  const prevStatus = usePrevious(status);

  useEffect(() => {
    const wasActive = prevStatus !== undefined && !isTerminalActivityStatus(prevStatus);
    if (wasActive && status && isTerminalActivityStatus(status)) {
      invalidateProjectBalance({ client, context });
    }
  }, [prevStatus, status, context, client]);
}
