import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'jotai';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EntityTypeDict } from '@/api/entitycore/types/entity-type';
import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { EntityLifecycleStatus } from '@/api/entitycore/types/shared/global';
import ActionMenu from '@/ui/segments/action-menu';

import type { ReactNode } from 'react';
import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { EntityTypeValue } from '@/entity-configuration/domain';

const push = vi.hoisted(() => vi.fn());
const buildHref = vi.hoisted(() => vi.fn());

vi.mock('next/navigation', () => ({
  notFound: vi.fn(),
  useRouter: () => ({ replace: vi.fn(), push }),
}));

vi.mock('@/features/feature-flags', () => ({
  useFlags: () => ({}),
}));

vi.mock('@/components/notification', () => ({
  useAppNotification: () => ({ error: vi.fn(), success: vi.fn() }),
}));

vi.mock('@/hooks/useCopyClipboard', () => ({
  useCopyToClipboard: () => [null, vi.fn(), null, false],
}));

vi.mock('@/ui/segments/workflows/config', () => ({
  listLaunchActionsFromDataViewEntity: ({ extendedType }: { extendedType: string }) =>
    extendedType === 'ion_channel_recording'
      ? [
          {
            activity: 'build',
            workflow: { targetType: 'ion_channel_build_campaign' },
            label: 'Build ion channel model',
            buildHref,
          },
        ]
      : [],
}));

const workspace = { virtualLabId: 'vl-1', projectId: 'proj-1' };
const buildTestId = 'data-view-action-build-ion_channel_build_campaign';

function makeIonChannelRecording(lifecycle_status?: string) {
  return {
    id: 'recording-1',
    name: 'Test recording',
    type: EntityTypeDict.IonChannelRecording,
    lifecycle_status,
  } as unknown as EntityTypeValue;
}

function renderActionMenu(entity: EntityTypeValue, type: TExtendedEntitiesTypeDict) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const ui: ReactNode = (
    <ActionMenu entity={entity} ctx={workspace} type={type} parentLink="/data" isPublicEntity />
  );
  return render(
    <QueryClientProvider client={qc}>
      <Provider>{ui}</Provider>
    </QueryClientProvider>
  );
}

describe('ActionMenu build launch action', () => {
  beforeEach(() => {
    push.mockReset();
    buildHref.mockReset();
  });

  it('starts the build workflow with the recording selected', () => {
    buildHref.mockReturnValue('/workflows/build/configure/ion-channel-build-campaign/wf_1');
    renderActionMenu(
      makeIonChannelRecording(EntityLifecycleStatus.Active),
      ExtendedEntitiesTypeDict.IonChannelRecording
    );

    // nothing is written before the user asks for it
    expect(buildHref).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId(buildTestId));

    expect(buildHref).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith('/workflows/build/configure/ion-channel-build-campaign/wf_1');
  });

  it('disables the build for a draft recording', () => {
    renderActionMenu(
      makeIonChannelRecording(EntityLifecycleStatus.Draft),
      ExtendedEntitiesTypeDict.IonChannelRecording
    );

    const build = screen.getByTestId(buildTestId);
    expect(build).toBeDisabled();
    fireEvent.click(build);
    expect(buildHref).not.toHaveBeenCalled();
  });
});
