import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/api/error';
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
const memberOf = (virtualLabId: string, projectId: string) => ({
  group_id: projectId,
  name: `proj/${virtualLabId}/${projectId}/member`,
  group_type: 'project' as const,
  virtual_lab_id: virtualLabId,
  project_id: projectId,
  role: 'member' as const,
});
const groups = {
  data: { groups: [memberOf('vlab-mine', 'proj-old'), memberOf('vlab-mine', 'proj-mine')] },
} as VlmUserGroupsResponse;
const workspace = { virtualLabId: 'vlab-link', projectId: 'proj-link' };
const notFound = () => new ApiError('not found', { status: 404 });
const existing = (...projectIds: string[]) =>
  mocks.getProject.mockImplementation(async ({ projectId }: { projectId: string }) => {
    if (!projectIds.includes(projectId)) throw notFound();
    return {};
  });

describe('resolveSharedLinkRedirect', () => {
  beforeEach(() => {
    mocks.requestUrl = `${ROOT}/vlab-link/proj-link/ai-assistants/claude`;
    mocks.getUserRecentWorkspace.mockResolvedValue({
      data: {
        recent_workspace: { workspace: { virtual_lab_id: 'vlab-mine', project_id: 'proj-old' } },
      },
    });
    mocks.getProject.mockReset();
    mocks.getEntity.mockReset();
  });

  it('redirects into the recent workspace when it exists, checking it once', async () => {
    existing('proj-old', 'proj-mine');
    await expect(resolveSharedLinkRedirect({ workspace, groups })).resolves.toBe(
      `${ROOT}/vlab-mine/proj-old/ai-assistants/claude`
    );
    expect(mocks.getProject).toHaveBeenCalledTimes(1);
    expect(mocks.getEntity).not.toHaveBeenCalled();
  });

  it('skips a deleted recent project for the next project the user can open', async () => {
    existing('proj-mine');
    await expect(resolveSharedLinkRedirect({ workspace, groups })).resolves.toBe(
      `${ROOT}/vlab-mine/proj-mine/ai-assistants/claude`
    );
  });

  it('shows the 403 when no fallback project exists', async () => {
    existing();
    await expect(resolveSharedLinkRedirect({ workspace, groups })).resolves.toBe(
      `${ROOT}/forbidden?reason=workspace`
    );
  });

  it('keeps the page of a public entity', async () => {
    mocks.requestUrl = `${ROOT}/vlab-link/proj-link/data/view/circuit/e-1/overview`;
    existing('proj-old');
    mocks.getEntity.mockResolvedValue({ authorized_public: true, authorized_project_id: 'x' });
    await expect(resolveSharedLinkRedirect({ workspace, groups })).resolves.toBe(
      `${ROOT}/vlab-mine/proj-old/data/view/circuit/e-1/overview`
    );
  });

  it('says private only when entitycore answers 403/404', async () => {
    mocks.requestUrl = `${ROOT}/vlab-link/proj-link/data/view/circuit/e-1/overview`;
    mocks.getEntity.mockRejectedValue(new ApiError('forbidden', { status: 403 }));
    await expect(resolveSharedLinkRedirect({ workspace, groups })).resolves.toBe(
      `${ROOT}/forbidden?reason=private-entity`
    );
    expect(mocks.getProject).not.toHaveBeenCalled();
  });

  it('falls back to the page rules when entitycore fails for another reason', async () => {
    mocks.requestUrl = `${ROOT}/vlab-link/proj-link/data/view/circuit/e-1/overview`;
    existing('proj-old');
    mocks.getEntity.mockRejectedValue(new ApiError('bad gateway', { status: 502 }));
    await expect(resolveSharedLinkRedirect({ workspace, groups })).resolves.toBe(
      `${ROOT}/vlab-mine/proj-old/data/browse/entity/circuit`
    );
  });

  it('shows the private 403 when the entity project no longer exists', async () => {
    mocks.requestUrl = `${ROOT}/vlab-link/proj-link/data/view/circuit/e-1/overview`;
    existing();
    mocks.getEntity.mockResolvedValue({
      authorized_public: false,
      authorized_project_id: 'proj-mine',
    });
    await expect(resolveSharedLinkRedirect({ workspace, groups })).resolves.toBe(
      `${ROOT}/forbidden?reason=private-entity`
    );
  });
});
