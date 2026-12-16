import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import { EntityLifecycleStatus } from '@/api/entitycore/types/shared/global';
import { getWorkflowLifecycleBlockReason } from '@/entity-configuration/domain/workflow-lifecycle-eligibility';
import { createScanConfigStore } from '@/features/scan-config/store';
import { LeftColumn } from '@/features/scan-config/template/columns';
import { type ConfigSchema, ScanConfigActivity } from '@/features/scan-config/types';
import {
  ScanConfigErrorsProvider,
  ScanConfigStoreProvider,
} from '@/features/scan-config/use-config-store';

import type { ComponentProps } from 'react';

vi.mock('@bprogress/next', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('next/navigation', () => ({ useParams: () => ({}), usePathname: () => '/' }));
vi.mock('@/features/feature-flags', () => ({ useFlags: () => ({}) }));
vi.mock('@/components/notification', () => ({ useAppNotification: () => ({ error: vi.fn() }) }));
vi.mock('@/ui/hooks/use-workspace', () => ({
  useWorkspace: () => ({ virtualLabId: 'lab', projectId: 'project' }),
}));

const schema = { group_order: [], properties: {} } as unknown as ConfigSchema;

const READ_ONLY = { readOnly: true, testId: 'scan-config-generate-new-campaign' };
const EDITOR = { readOnly: false, testId: 'scan-config-submit' };

function renderLeftColumn(status: string, readOnly: boolean) {
  const props = {
    schema,
    readOnly,
    activity: ScanConfigActivity.Simulate,
    entity: { id: 'circuit', type: 'circuit', lifecycle_status: status },
  } as unknown as ComponentProps<typeof LeftColumn>['props'];
  const state = { campaignId: 'campaign', loading: false } as ComponentProps<
    typeof LeftColumn
  >['state'];

  render(
    <Provider>
      <ScanConfigStoreProvider store={createScanConfigStore({})}>
        <ScanConfigErrorsProvider schema={schema}>
          <LeftColumn props={props} state={state} />
        </ScanConfigErrorsProvider>
      </ScanConfigStoreProvider>
    </Provider>
  );
}

describe.each([READ_ONLY, EDITOR])('$testId on a circuit', ({ readOnly, testId }) => {
  it('is enabled when the circuit is active', () => {
    renderLeftColumn(EntityLifecycleStatus.Active, readOnly);
    expect(screen.getByTestId(testId)).toBeEnabled();
  });

  it.each([
    EntityLifecycleStatus.Draft,
    EntityLifecycleStatus.Disqualified,
  ])('is disabled and says why when the circuit is %s', async (status) => {
    renderLeftColumn(status, readOnly);
    const button = screen.getByTestId(testId);
    expect(button).toBeDisabled();

    fireEvent.pointerMove(button.parentElement as HTMLElement);
    const reason = getWorkflowLifecycleBlockReason({ lifecycle_status: status }) as string;
    expect((await screen.findByRole('tooltip')).textContent).toContain(reason);
  });
});
