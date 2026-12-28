import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  createAnalysisNotebookTemplate,
  getAnalysisNotebookTemplate,
  getAnalysisNotebookTemplates,
  updateAnalysisNotebookTemplate,
} from '@/api/entitycore/queries/analysis-notebook-template';
import { EntityTypeDict } from '@/api/entitycore/types/entity-type';
import {
  findChildCopies,
  patchNotebookMetadataInProjects,
  syncNotebookToProjects,
} from '@/services/notebooks/sync-template-notebooks';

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

/** Answers the name filter, the assignment ID filter, or both, with the student copy. */
function answerWith({ byName = false, byAssignmentId = false }) {
  vi.mocked(getAnalysisNotebookTemplates).mockImplementation(async ({ filters }) => {
    const hit =
      (byName && filters?.name === STUDENT_COPY.name) ||
      (byAssignmentId && filters?.assignment_id === STUDENT_COPY.assignment_id);
    return { data: hit ? [STUDENT_COPY] : [] } as never;
  });
}

beforeEach(() => {
  vi.mocked(getAnalysisNotebookTemplate).mockResolvedValue(TEMPLATE as never);
  answerWith({ byName: true });
  vi.mocked(getAnalysisNotebookTemplates).mockClear();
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

  it('finds the copy by assignment ID when no previous name is known', async () => {
    answerWith({ byAssignmentId: true });

    await syncNotebookToProjects(syncArgs);

    expect(createAnalysisNotebookTemplate).not.toHaveBeenCalled();
    expect(updateAnalysisNotebookTemplate).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        id: STUDENT_COPY.id,
        payload: expect.objectContaining({ name: TEMPLATE.name }),
      })
    );
  });

  it('creates a fresh copy when neither a name nor the assignment ID matches', async () => {
    answerWith({});

    await syncNotebookToProjects(syncArgs);

    expect(createAnalysisNotebookTemplate).toHaveBeenCalledOnce();
    expect(updateAnalysisNotebookTemplate).not.toHaveBeenCalled();
  });
});

describe('finding a student copy', () => {
  const context = { virtualLabId: 'vl-1', projectId: 'proj-student' };

  it('stops at the first name that matches', async () => {
    answerWith({ byName: true, byAssignmentId: true });

    const copies = await findChildCopies({
      names: [STUDENT_COPY.name, 'Other'],
      assignmentId: 'A-1',
      context,
    });

    expect(copies).toEqual([STUDENT_COPY]);
    expect(getAnalysisNotebookTemplates).toHaveBeenCalledOnce();
  });

  it('finds nothing without a name match or an assignment ID', async () => {
    answerWith({ byAssignmentId: true });

    expect(await findChildCopies({ names: ['Other', undefined], context })).toEqual([]);
  });

  it('releases the assignment ID from a copy that kept an old name', async () => {
    answerWith({ byAssignmentId: true });

    await patchNotebookMetadataInProjects({
      virtualLabId: 'vl-1',
      notebookName: 'Renamed holder',
      assignmentId: 'A-1',
      targetProjectIds: ['proj-student'],
      patch: { assignment_id: null },
    });

    expect(updateAnalysisNotebookTemplate).toHaveBeenCalledExactlyOnceWith({
      id: STUDENT_COPY.id,
      payload: { assignment_id: null },
      context,
    });
  });
});
