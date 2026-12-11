import { useQuery } from '@tanstack/react-query';

import { adminQueryKeys } from '../../../query-keys';
import { listAllLabProjects } from '../../virtual-lab/api/admin';
import { findReserveId, getAccount, listAllProjectAccounts, listPricesFor } from '../api';
import { creditAccounts, priceKey } from '../helpers';

import type { TPriceScope, TProjectName } from '../types';

export const useAccount = (accountId?: string) =>
  useQuery({
    queryKey: adminQueryKeys.accountingAccount(accountId ?? ''),
    queryFn: ({ signal }) => getAccount(accountId ?? '', signal),
    enabled: !!accountId,
  });

export const usePricesFor = (scope: TPriceScope) =>
  useQuery({
    queryKey: adminQueryKeys.accountingPricesFor(priceKey(scope)),
    queryFn: ({ signal }) => listPricesFor(scope, signal),
  });

/** A lab's projects by id, as the platform names them. */
export function useLabProjectNames(vlabId: string, enabled = true) {
  const names = useQuery({
    queryKey: adminQueryKeys.labProjectNames(vlabId),
    queryFn: ({ signal }) => listAllLabProjects(vlabId, signal),
    enabled,
  });
  return {
    names: new Map<string, TProjectName>(
      (names.data ?? []).map(({ id, name, deleted }) => [id, { name, deleted }])
    ),
    loaded: names.isSuccess,
  };
}

/** The lab's accounts with platform names; without names, accounting's own. */
export function useLabCredits(vlabId: string, enabled = true) {
  const lab = useAccount(enabled ? vlabId : undefined);
  const projects = useQuery({
    queryKey: adminQueryKeys.accountingAllProjects(vlabId),
    queryFn: ({ signal }) => listAllProjectAccounts(vlabId, signal),
    enabled,
  });
  const { names: named } = useLabProjectNames(vlabId, enabled);

  return {
    data: lab.data && projects.data ? creditAccounts(lab.data, projects.data, named) : undefined,
    error: lab.error ?? projects.error,
  };
}

export const useReserveId = (projectId: string, enabled = true) =>
  useQuery({
    queryKey: adminQueryKeys.accountingReserveId(projectId),
    queryFn: ({ signal }) => findReserveId(projectId, signal),
    enabled,
    staleTime: (query) => (query.state.data ? 10 * 60_000 : 0),
  });
