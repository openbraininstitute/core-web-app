'use client';

import { useApolloClient } from '@apollo/client/react';
import { useEffect } from 'react';

import { evictBalances } from '@/features/payments/cache';
import { usePrevious } from '@/hooks/hooks';

import { isTerminalActivityStatus } from '../status';

import type { ApolloClient } from '@apollo/client';
import type { TActivityStatus } from '@/api/entitycore/types/entities/task-activity';
import type { WorkspaceContext } from '@/types/common';

/**
 * Reads the balance again: the lab's (`BalanceCard`) and the project's (top-nav `Wallet`).
 * Evicting the cached `balance` fields makes every mounted query that shows them refetch;
 * Apollo dedupes identical in-flight queries, so several task rows finishing on the same
 * poll tick cause one request per balance, not one per row.
 */
export function invalidateProjectBalance({
  client,
  context,
}: {
  client: ApolloClient;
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
  const client = useApolloClient();
  const prevStatus = usePrevious(status);

  useEffect(() => {
    const wasActive = prevStatus !== undefined && !isTerminalActivityStatus(prevStatus);
    if (wasActive && status && isTerminalActivityStatus(status)) {
      invalidateProjectBalance({ client, context });
    }
  }, [prevStatus, status, context, client]);
}
