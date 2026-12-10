import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from 'next-auth/react';

import { getOnboarding, setOnboardingStatus } from '@/api/workspace-manager/queries/viewer';
import { OnboardingFeature } from '@/api/workspace-manager/types/schema';
import { workspaceManagerKeys } from '@/ui/use-query-keys/workspace-manager';

import type { TOnboardingFeature } from '@/api/workspace-manager/types/schema';

const FEATURES: ReadonlySet<string> = new Set(Object.values(OnboardingFeature));

/** Maps a tour id such as `workspace-project` to its feature, or null when the server has none. */
export function toOnboardingFeature(tour: string): TOnboardingFeature | null {
  const feature = tour.toUpperCase().replaceAll('-', '_');
  return FEATURES.has(feature) ? (feature as TOnboardingFeature) : null;
}

export function useOnboardingStatus() {
  const session = useSession();

  const query = useQuery({
    queryKey: workspaceManagerKeys.onboarding(),
    queryFn: getOnboarding,
    staleTime: Infinity,
    retry: 2,
    enabled: session.status === 'authenticated',
  });

  return {
    data: query.data,
    isLoading: query.isLoading,
    isFetched: query.isFetched,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
  };
}

export function useUpdateOnboardingStatus() {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: async ({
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
      if (!feature) return null;
      return setOnboardingStatus({
        feature,
        body: { completed, currentStep: current_step, dismissed },
      });
    },
    onError() {
      queryClient.invalidateQueries({ queryKey: workspaceManagerKeys.onboarding() });
    },
    onSuccess: (data, { tour }) => {
      const status = data?.find((s) => s.feature === toOnboardingFeature(tour));
      if (status?.completed || status?.dismissed) {
        queryClient.setQueryData(workspaceManagerKeys.onboarding(), data);
      }
    },
  });

  return {
    mutate: mutation.mutate,
    mutateAsync: mutation.mutateAsync,
    isLoading: mutation.isPending,
    error: mutation.error,
  };
}
