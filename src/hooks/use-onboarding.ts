import { useSession } from 'next-auth/react';

import { unwrapPayload } from '@/api/workspace-manager/errors';
import {
  SetOnboardingStatusDocument,
  ViewerOnboardingDocument,
} from '@/api/workspace-manager/gql/graphql';
import { useWorkspaceMutation, useWorkspaceQuery } from '@/api/workspace-manager/hooks';
import { log } from '@/utils/logger';

import type { TOnboardingFeature } from '@/api/workspace-manager/gql/graphql';

const FEATURES: ReadonlySet<string> = new Set<TOnboardingFeature>([
  'WORKSPACE_DATA',
  'WORKSPACE_PROJECT',
  'WORKSPACE_WORKFLOW',
  'SIMULATION_SPIKE_REPLAY',
]);

export function toOnboardingFeature(tour: string): TOnboardingFeature | null {
  const feature = tour.toUpperCase().replaceAll('-', '_');
  return FEATURES.has(feature) ? (feature as TOnboardingFeature) : null;
}

export function useOnboardingStatus() {
  const session = useSession();
  const query = useWorkspaceQuery(ViewerOnboardingDocument, {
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

export function useUpdateOnboardingStatus() {
  const [setStatus, { loading, error }] = useWorkspaceMutation(SetOnboardingStatusDocument);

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
    mutate: (vars: Parameters<typeof mutateAsync>[0]) => {
      mutateAsync(vars).catch((e) => log('warn', 'Failed to save onboarding status', e));
    },
    mutateAsync,
    isLoading: loading,
    error,
  };
}
