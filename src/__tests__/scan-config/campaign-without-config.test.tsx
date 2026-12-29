import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
  ScanConfigCampaignOriginActionDict,
  ScanConfigModeSearchParam,
} from '@/features/scan-config/helpers';
import {
  ScanConfigWorkflowProvider,
  useScanConfigWorkflow,
} from '@/features/scan-config/workflow/context';
import {
  ScanConfigEntitySourceMode,
  ScanConfigWorkflowStatus,
} from '@/features/scan-config/workflow/types';

import type { ComponentProps } from 'react';

type TProps = ComponentProps<typeof ScanConfigWorkflowProvider>;

vi.mock('@/features/scan-config/workflow/entity-provider', () => ({
  ScanConfigWorkflowEntityProvider: ({ children }: { children: (entity: object) => unknown }) =>
    children({}),
}));

function Status() {
  const { status, editor } = useScanConfigWorkflow();
  return (
    <>
      <p>{status}</p>
      <p>{editor.readOnly ? 'read-only' : 'editable'}</p>
    </>
  );
}

const open = (config: object | null, mode?: string) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ScanConfigWorkflowProvider
        definition={
          {
            entity: { mode: ScanConfigEntitySourceMode.Session },
            campaign: { resolve: async () => ({ campaign: { id: 'campaign' }, config }) },
          } as unknown as TProps['definition']
        }
        scanConfig={{} as TProps['scanConfig']}
        workspace={{ virtualLabId: 'lab', projectId: 'project' }}
        routeParams={{}}
        searchParams={{ origin: 'campaign', [ScanConfigModeSearchParam]: mode }}
      >
        <Status />
      </ScanConfigWorkflowProvider>
    </QueryClientProvider>
  );

describe('the editor opened from a campaign', () => {
  it('waits for the campaign, then opens its config', async () => {
    open({ form: { initialize: {} } });

    expect(screen.getByText(ScanConfigWorkflowStatus.Pending)).toBeInTheDocument();
    expect(await screen.findByText(ScanConfigWorkflowStatus.Ready)).toBeInTheDocument();
    expect(screen.getByText('editable')).toBeInTheDocument();
  });

  it('opens read-only when the campaign has no config', async () => {
    open(null);

    expect(await screen.findByText(ScanConfigWorkflowStatus.Ready)).toBeInTheDocument();
    expect(screen.getByText('read-only')).toBeInTheDocument();
  });

  it('is blocked when there is no config to duplicate', async () => {
    open(null, ScanConfigCampaignOriginActionDict.Duplicate);

    expect(await screen.findByText(ScanConfigWorkflowStatus.Blocked)).toBeInTheDocument();
  });
});
