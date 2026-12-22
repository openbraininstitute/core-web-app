import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  createAnalysisNotebookTemplate,
  getAnalysisNotebookTemplate,
  getAnalysisNotebookTemplates,
  updateAnalysisNotebookTemplate,
} from '@/api/entitycore/queries/analysis-notebook-template';
import { EntityTypeDict } from '@/api/entitycore/types/entity-type';
import { syncNotebookToProjects } from '@/services/notebooks/sync-template-notebooks';

vi.mock('@/api/entitycore/queries/analysis-notebook-template', () => ({
  createAnalysisNotebookTemplate: vi.fn(async () => ({ id: 'nb-created' })),
  getAnalysisNotebookTemplate: vi.fn(),
  getAnalysisNotebookTemplates: vi.fn(),
  updateAnalysisNotebookTemplate: vi.fn(async () => ({})),
}));
vi.mock('@/api/entitycore/queries/assets', () => ({
  deleteAsset: vi.fn(async () => ({})),
  downloadAsset: vi.fn(),
  getAssets: vi.fn(async () => ({ data: [] })),
}));
vi.mock('@/api/entitycore/queries/experimental/analysis-notebook-template', () => ({
  uploadNotebookTemplateFile: vi.fn(async () => ({})),
}));
vi.mock('@/api/entitycore/queries/general/contribution', () => ({
  createContribution: vi.fn(async () => ({})),
  deleteContribution: vi.fn(async () => ({})),
  getContributions: vi.fn(async () => ({ data: [] })),
}));

const TEMPLATE = {
  id: 'nb-template',
  name: 'Week 1 analysis',
  description: 'New description',
  assignment_id: 'A-1',
};

const STUDENT_COPY = {
  id: 'nb-copy',
  name: 'Old name',
  description: 'Old description',
  assignment_id: 'A-1',
};

const syncArgs: Parameters<typeof syncNotebookToProjects>[0] = {
  virtualLabId: 'vl-1',
  templateProjectId: 'proj-template',
  templateEntityId: TEMPLATE.id,
  entityType: EntityTypeDict.AnalysisNotebookTemplate,
  notebookName: TEMPLATE.name,
  targetProjectIds: ['proj-student'],
};

beforeEach(() => {
  vi.mocked(getAnalysisNotebookTemplate).mockResolvedValue(TEMPLATE as never);
  vi.mocked(getAnalysisNotebookTemplates).mockImplementation(
    async ({ filters }) =>
      (filters?.name === STUDENT_COPY.name ? { data: [STUDENT_COPY] } : { data: [] }) as never
  );
  vi.mocked(createAnalysisNotebookTemplate).mockClear();
  vi.mocked(updateAnalysisNotebookTemplate).mockClear();
});

describe('syncing a renamed notebook', () => {
  it('finds the copy under its previous name and renames it instead of creating another', async () => {
    await syncNotebookToProjects({ ...syncArgs, previousName: STUDENT_COPY.name });

    expect(createAnalysisNotebookTemplate).not.toHaveBeenCalled();
    expect(updateAnalysisNotebookTemplate).toHaveBeenCalledExactlyOnceWith({
      id: STUDENT_COPY.id,
      payload: { name: TEMPLATE.name, description: TEMPLATE.description },
      context: { virtualLabId: 'vl-1', projectId: 'proj-student' },
    });
  });

  it('creates a fresh copy when no previous name is known', async () => {
    await syncNotebookToProjects(syncArgs);

    expect(createAnalysisNotebookTemplate).toHaveBeenCalledOnce();
    expect(updateAnalysisNotebookTemplate).not.toHaveBeenCalled();
  });
});
