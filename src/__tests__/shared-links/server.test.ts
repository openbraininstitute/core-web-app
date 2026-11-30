import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resolveSharedLinkRedirect } from '@/features/shared-links/server';

import type { VlmUserGroupsResponse } from '@/api/virtual-lab-svc/queries/types';

const mocks = vi.hoisted(() => ({
  requestUrl: '',
  getProject: vi.fn(),
  getUserRecentWorkspace: vi.fn(),
  getEntity: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ 'x-obi-request-url': mocks.requestUrl }),
}));
vi.mock('@/api/virtual-lab-svc/queries/project', () => ({ getProject: mocks.getProject }));
vi.mock('@/api/virtual-lab-svc/queries/user', () => ({
  getUserRecentWorkspace: mocks.getUserRecentWorkspace,
}));
vi.mock('@/api/entitycore/queries/general/entity', () => ({ getEntity: mocks.getEntity }));

const ROOT = '/app/virtual-lab';
const groups = {
  data: {
    groups: [
      {
        group_id: 'g1',
        name: 'proj/vlab-mine/proj-mine/member',
        group_type: 'project',
        virtual_lab_id: 'vlab-mine',
        project_id: 'proj-mine',
        role: 'member',
      },
    ],
  },
} as VlmUserGroupsResponse;
const workspace = { virtualLabId: 'vlab-link', projectId: 'proj-link' };

describe('resolveSharedLinkRedirect', () => {
  beforeEach(() => {
    mocks.requestUrl = `${ROOT}/vlab-link/proj-link/ai-assistants/claude`;
    mocks.getUserRecentWorkspace.mockResolvedValue({ data: null });
  });

  it('redirects into a workspace that exists', async () => {
    mocks.getProject.mockResolvedValue({});
    await expect(resolveSharedLinkRedirect({ workspace, groups })).resolves.toBe(
      `${ROOT}/vlab-mine/proj-mine/ai-assistants/claude`
    );
    expect(mocks.getEntity).not.toHaveBeenCalled();
  });

  it('shows the 403 instead of redirecting into a project that no longer exists', async () => {
    mocks.getProject.mockRejectedValue(new Error('404'));
    await expect(resolveSharedLinkRedirect({ workspace, groups })).resolves.toBe(
      `${ROOT}/forbidden?reason=workspace`
    );
  });

  it('reads the entity of a detail-view link and keeps its page when public', async () => {
    mocks.requestUrl = `${ROOT}/vlab-link/proj-link/data/view/circuit/e-1/overview`;
    mocks.getProject.mockResolvedValue({});
    mocks.getEntity.mockResolvedValue({ authorized_public: true, authorized_project_id: 'x' });
    await expect(resolveSharedLinkRedirect({ workspace, groups })).resolves.toBe(
      `${ROOT}/vlab-mine/proj-mine/data/view/circuit/e-1/overview`
    );
  });
});
