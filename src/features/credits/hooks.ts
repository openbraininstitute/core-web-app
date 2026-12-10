import { useQuery } from '@tanstack/react-query';

import { getCreditConversion } from '@/api/workspace-manager/queries/billing';
import { workspaceManagerKeys } from '@/ui/use-query-keys/workspace-manager';

type TCreditConversionPayload = { credits: number; currency: string };

export function useCreditConversionQuery({
  enabled,
  payload,
}: {
  enabled: boolean;
  payload: TCreditConversionPayload | null;
}) {
  return useQuery({
    queryKey: workspaceManagerKeys.creditConversion(payload ?? {}),
    // biome-ignore lint/style/noNonNullAssertion: queryFn only runs when payload is present
    queryFn: () => getCreditConversion(payload!),
    enabled: enabled && Boolean(payload),
    staleTime: 30_000,
  });
}
