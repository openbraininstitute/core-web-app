import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { updateAnalysisNotebookResult } from '@/api/entitycore/queries/analysis-notebook-result';
import {
  getAnalysisNotebookTemplates,
  updateAnalysisNotebookTemplate,
} from '@/api/entitycore/queries/analysis-notebook-template';
import { getAssets } from '@/api/entitycore/queries/assets';
import { getContributions } from '@/api/entitycore/queries/general/contribution';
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
vi.mock('@/api/entitycore/queries/analysis-notebook-result', () => ({
  updateAnalysisNotebookResult: vi.fn(async () => ({})),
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

const RESULT_RECORD = {
  id: 'res-1',
  type: EntityTypeDict.AnalysisNotebookResult,
  name: 'Old result',
  description: 'Old result description',
} as unknown as EntityCoreObjectTypes;

function renderModal(record = RECORD) {
  render(<UpdateNotebookModal open onClose={vi.fn()} record={record} />, { wrapper });
  return {
    name: screen.getByLabelText('Name') as HTMLInputElement,
    description: screen.getByLabelText('Description') as HTMLTextAreaElement,
    confirm: screen.getByRole('button', { name: 'Confirm' }),
  };
}

beforeEach(() => {
  vi.mocked(getAnalysisNotebookTemplates).mockResolvedValue({ data: [] } as never);
  vi.mocked(updateAnalysisNotebookTemplate).mockClear();
  vi.mocked(updateAnalysisNotebookResult).mockClear();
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

describe('editing a notebook result name and description', () => {
  it('patches the result, without the template-only name check', async () => {
    const { name, description, confirm } = renderModal(RESULT_RECORD);
    expect(name.value).toBe('Old result');
    expect(description.value).toBe('Old result description');

    fireEvent.change(name, { target: { value: 'New result' } });
    fireEvent.change(description, { target: { value: 'New result description' } });

    await waitFor(() => expect(confirm).toBeEnabled());
    fireEvent.click(confirm);

    await waitFor(() =>
      expect(updateAnalysisNotebookResult).toHaveBeenCalledExactlyOnceWith({
        id: 'res-1',
        payload: { name: 'New result', description: 'New result description' },
        context: { virtualLabId: 'vl-1', projectId: 'proj-1' },
      })
    );
    expect(updateAnalysisNotebookTemplate).not.toHaveBeenCalled();
    expect(getAnalysisNotebookTemplates).not.toHaveBeenCalled();
  });

  it('allows a details-only edit on a result with no contributions or notebook asset', async () => {
    vi.mocked(getAssets).mockResolvedValueOnce({ data: [] } as never);
    vi.mocked(getContributions).mockResolvedValueOnce({ data: [] } as never);
    const { description, confirm } = renderModal(RESULT_RECORD);

    fireEvent.change(description, { target: { value: 'Edited' } });

    await waitFor(() => expect(confirm).toBeEnabled());
  });
});
