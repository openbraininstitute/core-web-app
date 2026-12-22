import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  getAnalysisNotebookTemplates,
  updateAnalysisNotebookTemplate,
} from '@/api/entitycore/queries/analysis-notebook-template';
import { EntityTypeDict } from '@/api/entitycore/types/entity-type';
import { AssetLabel } from '@/api/entitycore/types/shared/global';
import { UpdateNotebookModal } from '@/features/notebooks/components/update-notebook-modal';

import type { ReactNode } from 'react';
import type { EntityCoreObjectTypes } from '@/api/entitycore/types';

vi.mock('@/components/notification', () => ({
  useAppNotification: () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn() }),
}));
vi.mock('@/ui/hooks/use-workspace', () => ({
  useWorkspace: () => ({ virtualLabId: 'vl-1', projectId: 'proj-1' }),
}));
vi.mock('@/api/entitycore/queries/analysis-notebook-template', () => ({
  getAnalysisNotebookTemplates: vi.fn(async () => ({ data: [] })),
  updateAnalysisNotebookTemplate: vi.fn(async () => ({})),
}));
vi.mock('@/api/entitycore/queries/assets', () => ({
  deleteAsset: vi.fn(),
  getAssets: vi.fn(async () => ({
    data: [{ id: 'a-1', path: 'nb.ipynb', label: AssetLabel.jupyter_notebook }],
  })),
}));
vi.mock('@/api/entitycore/queries/general/contribution', () => ({
  createContribution: vi.fn(),
  deleteContribution: vi.fn(),
  getContributions: vi.fn(async () => ({
    data: [
      { id: 'c-1', agent: { id: 'ag-1', pref_label: 'Ada' }, role: { id: 'r-1', name: 'author' } },
    ],
  })),
}));

const RECORD = {
  id: 'nb-1',
  type: EntityTypeDict.AnalysisNotebookTemplate,
  name: 'Old name',
  description: 'Old description',
  assignment_id: null,
} as unknown as EntityCoreObjectTypes;

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function renderModal() {
  render(<UpdateNotebookModal open onClose={vi.fn()} record={RECORD} />, { wrapper });
  return {
    name: screen.getByLabelText('Name') as HTMLInputElement,
    description: screen.getByLabelText('Description') as HTMLTextAreaElement,
    confirm: screen.getByRole('button', { name: 'Confirm' }),
  };
}

beforeEach(() => {
  vi.mocked(getAnalysisNotebookTemplates).mockResolvedValue({ data: [] } as never);
  vi.mocked(updateAnalysisNotebookTemplate).mockClear();
});

describe('editing a notebook name and description', () => {
  it('sends only the changed fields', async () => {
    const { name, description, confirm } = renderModal();
    expect(name.value).toBe('Old name');
    expect(description.value).toBe('Old description');

    fireEvent.change(name, { target: { value: '  New name ' } });
    fireEvent.change(description, { target: { value: 'New description' } });

    await waitFor(() => expect(confirm).toBeEnabled(), { timeout: 3000 });
    fireEvent.click(confirm);

    await waitFor(() =>
      expect(updateAnalysisNotebookTemplate).toHaveBeenCalledExactlyOnceWith({
        id: 'nb-1',
        payload: { name: 'New name', description: 'New description' },
        context: { virtualLabId: 'vl-1', projectId: 'proj-1' },
      })
    );
  });

  it('blocks a name another notebook in the project already uses', async () => {
    vi.mocked(getAnalysisNotebookTemplates).mockResolvedValue({
      data: [{ id: 'nb-other', name: 'Taken' }],
    } as never);
    const { name, confirm } = renderModal();

    fireEvent.change(name, { target: { value: 'Taken' } });

    await waitFor(() => expect(screen.getByText(/already exists/)).toBeVisible(), {
      timeout: 3000,
    });
    expect(confirm).toBeDisabled();
  });

  it('blocks an empty description', async () => {
    const { description, confirm } = renderModal();

    fireEvent.change(description, { target: { value: '   ' } });

    await waitFor(() => expect(screen.getByText('Description is required')).toBeVisible());
    expect(confirm).toBeDisabled();
  });
});
