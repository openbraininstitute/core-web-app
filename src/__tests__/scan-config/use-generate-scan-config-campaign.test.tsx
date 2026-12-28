import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { useGenerateScanConfigCampaign } from '@/features/scan-config/components/hooks/use-generate-scan-config-campaign';
import { ScanConfigActivity } from '@/features/scan-config/types';
import { keyBuilder } from '@/ui/use-query-keys/workspace';

import type { ReactNode } from 'react';

vi.mock('@/api/one/scan-config', () => ({
  generateScanConfigCampaign: vi.fn(async () => 'campaign-1'),
}));

describe('useGenerateScanConfigCampaign', () => {
  it('marks the Workflows table stale, so a new campaign shows there straight away', async () => {
    const client = new QueryClient();
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    const { result } = renderHook(
      () =>
        useGenerateScanConfigCampaign({
          ctx: { virtualLabId: 'vlab', projectId: 'proj' },
          activity: ScanConfigActivity.Build,
          entityType: ExtendedEntitiesTypeDict.Memodel,
          campaignEntityType: ExtendedEntitiesTypeDict.MEModelBuildCampaign,
        }),
      { wrapper }
    );

    await act(async () => {
      await result.current.mutateAsync({ config: {}, generatedApiUrl: 'url' });
    });

    expect(invalidate).toHaveBeenCalledWith({ queryKey: keyBuilder.workflowActivities() });
  });
});
