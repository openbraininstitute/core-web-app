import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { WorkspaceSection } from '@/constants';
import { MiniDetailViewRenderer } from '@/ui/segments/mini-detail-view';
import { MiniDetailKeepOpenTestId } from '@/ui/segments/mini-detail-view/constants';

import type { EntityCoreObjectTypes } from '@/api/entitycore/types';

vi.mock('@/ui/hooks/use-workspace', () => ({
  useWorkspace: () => ({ virtualLabId: 'vl-1', projectId: 'proj-1' }),
}));
vi.mock('@bprogress/next', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/ui/segments/workflows/config', () => ({
  WORKFLOW_SESSION_ID_SEARCH_PARAM: 'workflow_session_id',
}));
vi.stubGlobal(
  'IntersectionObserver',
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
);

const record = {
  id: 'icm-1',
  name: 'NaTg',
  type: ExtendedEntitiesTypeDict.IonChannelModel,
} as unknown as EntityCoreObjectTypes;

function DetailWithActionBar({ testId, onAction }: { testId: string; onAction: () => void }) {
  const [open, setOpen] = useState(true);
  return (
    <QueryClientProvider client={new QueryClient()}>
      <div data-app-root="">
        {open && (
          <MiniDetailViewRenderer
            section={WorkspaceSection.Data}
            record={record}
            dataType={ExtendedEntitiesTypeDict.IonChannelModel}
            enableAnimation={false}
            onClose={() => setOpen(false)}
            dismissOnOutsideInteraction
          />
        )}
        {open && (
          <div data-testid={testId}>
            <button type="button" onClick={onAction}>
              action
            </button>
          </div>
        )}
      </div>
    </QueryClientProvider>
  );
}

function pressAction() {
  const button = screen.getByText('action');
  fireEvent.mouseDown(button);
  fireEvent.mouseUp(button);
  fireEvent.click(button);
}

describe('action bars shown beside an open mini detail view', () => {
  it.each(Object.values(MiniDetailKeepOpenTestId))('%s gets the first click', (testId) => {
    const onAction = vi.fn();
    render(<DetailWithActionBar testId={testId} onAction={onAction} />);
    pressAction();
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('mini-viewer')).toBeTruthy();
  });

  it('loses the first click of a bar that is not listed', () => {
    const onAction = vi.fn();
    render(<DetailWithActionBar testId="some-other-bar" onAction={onAction} />);
    pressAction();
    expect(onAction).not.toHaveBeenCalled();
  });
});
