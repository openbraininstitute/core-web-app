'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import { getConsortia } from '@/api/entitycore/queries/general/consortium-agent';
import { getOrganizations } from '@/api/entitycore/queries/general/organization-agent';
import { getOrCreateOwnPerson, getPersons } from '@/api/entitycore/queries/general/person-agent';
import { AgentType } from '@/ui/segments/contribute/shared/types';
import { keyBuilder } from '@/ui/use-query-keys/data';
import { logError } from '@/utils/logger';

/** `getPersons`, after making sure the user's own person exists, once per page load. */
export function usePersonsQueryFn(): typeof getPersons {
  const queryClient = useQueryClient();

  return useCallback(
    async (args) => {
      await queryClient.ensureQueryData({
        queryKey: keyBuilder.ownPerson(),
        queryFn: () =>
          getOrCreateOwnPerson().catch((error: unknown) => {
            logError("Could not get or create the user's own person", error);
            return null;
          }),
        gcTime: Infinity,
      });
      return getPersons(args);
    },
    [queryClient]
  );
}

/** The function that lists the agents of each contributor type. */
export function useAgentQueryFns() {
  const personsQueryFn = usePersonsQueryFn();

  return useMemo(
    () => ({
      [AgentType.Person.key]: personsQueryFn,
      [AgentType.Organization.key]: getOrganizations,
      [AgentType.Consortium.key]: getConsortia,
    }),
    [personsQueryFn]
  );
}
