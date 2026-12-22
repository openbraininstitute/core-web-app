import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { getVirtualLab } from '@/api/virtual-lab-svc/queries/virtual-lab';
import { NotebookToolbarActions } from '@/features/notebooks/components/notebook-toolbar-actions';
import { JupyterHubContext } from '@/features/notebooks/hooks/use-jupyter-hub-context';

import type { TJupyterHubSessions } from '@/features/notebooks/types';

vi.mock('@/ui/hooks/use-workspace', () => ({
  useWorkspace: () => ({ virtualLabId: 'vl-1', projectId: 'proj-1' }),
}));
vi.mock('@/api/virtual-lab-svc/queries/virtual-lab', () => ({
  getVirtualLab: vi.fn(),
}));
vi.mock('@/features/notebooks/hooks/use-run-notebook', () => ({
  useNotebookProfiles: () => ({ profiles: [], defaultProfile: undefined }),
}));
vi.mock('@/ui/segments/explore/upload-data-button', () => ({
  UploadDataButton: () => <button type="button">Upload</button>,
}));
vi.mock('@/features/notebooks/components/session-size-panel', () => ({
  SessionSizePanel: () => <div data-testid="session-size-panel" />,
}));

const openJupyterHub = vi.fn();
const hub = {
  panel: null,
  openJupyterHub,
  pendingLaunch: undefined,
  launchBusy: false,
  creditsModal: null,
} as unknown as TJupyterHubSessions;

function renderActions(
  dataType:
    | typeof ExtendedEntitiesTypeDict.AnalysisNotebookTemplate
    | typeof ExtendedEntitiesTypeDict.AnalysisNotebookResult
) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <JupyterHubContext value={hub}>
        <NotebookToolbarActions dataType={dataType} />
      </JupyterHubContext>
    </QueryClientProvider>
  );
}

const jupyterHubButton = () => screen.findByTestId('open-jupyterhub-button');

beforeEach(() => {
  openJupyterHub.mockClear();
  vi.mocked(getVirtualLab).mockResolvedValue({ id: 'vl-1' } as never);
});

describe('NotebookToolbarActions', () => {
  it('shows Upload and Open JupyterHub on the Notebooks tab', async () => {
    renderActions(ExtendedEntitiesTypeDict.AnalysisNotebookTemplate);
    expect(await jupyterHubButton()).toHaveTextContent('Open JupyterHub');
    expect(screen.getByRole('button', { name: 'Upload' })).toBeInTheDocument();
  });

  it('leaves Upload out on the Results tab', async () => {
    renderActions(ExtendedEntitiesTypeDict.AnalysisNotebookResult);
    await jupyterHubButton();
    expect(screen.queryByRole('button', { name: 'Upload' })).not.toBeInTheDocument();
  });

  it('keeps Upload in the course template project', async () => {
    vi.mocked(getVirtualLab).mockResolvedValue({
      id: 'vl-1',
      course: { id: 'c-1', template_project_id: 'proj-1' },
    } as never);
    renderActions(ExtendedEntitiesTypeDict.AnalysisNotebookTemplate);
    await jupyterHubButton();
    expect(screen.getByRole('button', { name: 'Upload' })).toBeInTheDocument();
  });

  it('opens the hub directly for a course student, with no Upload and no size menu', async () => {
    vi.mocked(getVirtualLab).mockResolvedValue({
      id: 'vl-1',
      course: { id: 'c-1', template_project_id: 'other-project' },
    } as never);
    renderActions(ExtendedEntitiesTypeDict.AnalysisNotebookTemplate);
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Upload' })).not.toBeInTheDocument()
    );
    fireEvent.click(await jupyterHubButton());
    expect(openJupyterHub).toHaveBeenCalledWith({ reuseExisting: true });
    expect(screen.queryByTestId('session-size-panel')).not.toBeInTheDocument();
  });
});
