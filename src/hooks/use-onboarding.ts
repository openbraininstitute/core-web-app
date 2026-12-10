import { useMutation, useQuery } from '@apollo/client/react';
import { useSession } from 'next-auth/react';

import { unwrapPayload } from '@/api/workspace-manager/errors';
import {
  SetOnboardingStatusDocument,
  ViewerOnboardingDocument,
} from '@/api/workspace-manager/gql/graphql';
import { log } from '@/utils/logger';

import type { OnboardingFeature } from '@/api/workspace-manager/gql/graphql';

const FEATURES: ReadonlySet<string> = new Set<OnboardingFeature>([
  'WORKSPACE_DATA',
  'WORKSPACE_PROJECT',
  'WORKSPACE_WORKFLOW',
  'SIMULATION_SPIKE_REPLAY',
]);

/** The server feature a tour is saved under (`workspace-data` → `WORKSPACE_DATA`), or null for
 * a tour the server does not track. */
export function toOnboardingFeature(tour: string): OnboardingFeature | null {
  const feature = tour.toUpperCase().replaceAll('-', '_');
  return FEATURES.has(feature) ? (feature as OnboardingFeature) : null;
}

/**
 * fetching onboarding status, one entry per feature
 */
export function useOnboardingStatus() {
  const session = useSession();
  const query = useQuery(ViewerOnboardingDocument, {
    skip: session.status !== 'authenticated',
  });

  return {
    data: query.data?.viewer.onboarding,
    isLoading: query.loading,
    isFetched: query.data !== undefined || query.error !== undefined,
    isError: query.error !== undefined,
    error: query.error,
    refetch: query.refetch,
  };
}

/**
 * updating onboarding status. The answer lists every feature, so the cached statuses (keyed by
 * feature) update themselves.
 */
export function useUpdateOnboardingStatus() {
  const [setStatus, { loading, error }] = useMutation(SetOnboardingStatusDocument);

  const mutateAsync = async ({
    tour,
    completed,
    current_step,
    dismissed,
  }: {
    tour: string;
    completed?: boolean;
    current_step?: number | null;
    dismissed?: boolean;
  }) => {
    const feature = toOnboardingFeature(tour);
    if (!feature) return;
    const { data } = await setStatus({
      variables: {
        input: { feature, completed, currentStep: current_step ?? undefined, dismissed },
      },
    });
    unwrapPayload(data?.setOnboardingStatus);
  };

  return {
    // A failed save only means the tour may show again; never worth an error on screen.
    mutate: (vars: Parameters<typeof mutateAsync>[0]) => {
      mutateAsync(vars).catch((e) => log('warn', 'Failed to save onboarding status', e));
    },
    mutateAsync,
    isLoading: loading,
    error,
  };
}
