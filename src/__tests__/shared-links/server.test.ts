import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/api/error';
import { Role } from '@/api/workspace-manager/types/schema';
import { resolveSharedLinkRedirect } from '@/features/shared-links/server';

import type { TUserMemberships } from '@/api/workspace-manager/types/schema';

const mocks = vi.hoisted(() => ({
  requestUrl: '',
  getProject: vi.fn(),
  getRecentWorkspace: vi.fn(),
  getEntity: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ 'x-obi-request-url': mocks.requestUrl }),
}));
vi.mock('@/api/workspace-manager/queries/project', () => ({ getProject: mocks.getProject }));
vi.mock('@/api/workspace-manager/queries/viewer', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/workspace-manager/queries/viewer')>()),
  getRecentWorkspace: mocks.getRecentWorkspace,
}));
vi.mock('@/api/entitycore/queries/general/entity', () => ({ getEntity: mocks.getEntity }));

const ROOT = '/app/virtual-lab';
const memberOf = (virtualLabId: string, projectId: string) => ({
  name: null,
  projectUuid: projectId,
  virtualLabUuid: virtualLabId,
  role: Role.Member,
});
const memberships: TUserMemberships = {
  groups: ['proj/vlab-mine/proj-old/member', 'proj/vlab-mine/proj-mine/member'],
  virtualLabs: [],
  projects: [memberOf('vlab-mine', 'proj-old'), memberOf('vlab-mine', 'proj-mine')],
};
const workspace = { virtualLabId: 'vlab-link', projectId: 'proj-link' };
const notFound = () => new ApiError('not found', { status: 404 });
const existing = (...projectIds: string[]) =>
  mocks.getProject.mockImplementation(async ({ context }: { context: { projectId: string } }) => {
    if (!projectIds.includes(context.projectId)) throw notFound();
    return {};
  });

describe('resolveSharedLinkRedirect', () => {
  beforeEach(() => {
    mocks.requestUrl = `${ROOT}/vlab-link/proj-link/ai-assistants/claude`;
    mocks.getRecentWorkspace.mockResolvedValue({
      virtualLabUuid: 'vlab-mine',
      projectUuid: 'proj-old',
    });
    mocks.getProject.mockReset();
    mocks.getEntity.mockReset();
  });

  it('redirects into the recent workspace when it exists, checking it once', async () => {
    existing('proj-old', 'proj-mine');
    await expect(resolveSharedLinkRedirect({ workspace, memberships })).resolves.toBe(
      `${ROOT}/vlab-mine/proj-old/ai-assistants/claude`
    );
    expect(mocks.getProject).toHaveBeenCalledTimes(1);
    expect(mocks.getEntity).not.toHaveBeenCalled();
  });

  it('skips a deleted recent project for the next project the user can open', async () => {
    existing('proj-mine');
    await expect(resolveSharedLinkRedirect({ workspace, memberships })).resolves.toBe(
      `${ROOT}/vlab-mine/proj-mine/ai-assistants/claude`
    );
  });

  it('shows the 403 when no fallback project exists', async () => {
    existing();
    await expect(resolveSharedLinkRedirect({ workspace, memberships })).resolves.toBe(
      `${ROOT}/forbidden?reason=workspace`
    );
  });

  it('keeps the page of a public entity', async () => {
    mocks.requestUrl = `${ROOT}/vlab-link/proj-link/data/view/circuit/e-1/overview`;
    existing('proj-old');
    mocks.getEntity.mockResolvedValue({ authorized_public: true, authorized_project_id: 'x' });
    await expect(resolveSharedLinkRedirect({ workspace, memberships })).resolves.toBe(
      `${ROOT}/vlab-mine/proj-old/data/view/circuit/e-1/overview`
    );
  });

  it('says private only when entitycore answers 403/404', async () => {
    mocks.requestUrl = `${ROOT}/vlab-link/proj-link/data/view/circuit/e-1/overview`;
    mocks.getEntity.mockRejectedValue(new ApiError('forbidden', { status: 403 }));
    await expect(resolveSharedLinkRedirect({ workspace, memberships })).resolves.toBe(
      `${ROOT}/forbidden?reason=private-entity`
    );
    expect(mocks.getProject).not.toHaveBeenCalled();
  });

  it('falls back to the page rules when entitycore fails for another reason', async () => {
    mocks.requestUrl = `${ROOT}/vlab-link/proj-link/data/view/circuit/e-1/overview`;
    existing('proj-old');
    mocks.getEntity.mockRejectedValue(new ApiError('bad gateway', { status: 502 }));
    await expect(resolveSharedLinkRedirect({ workspace, memberships })).resolves.toBe(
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
    await expect(resolveSharedLinkRedirect({ workspace, memberships })).resolves.toBe(
      `${ROOT}/forbidden?reason=private-entity`
    );
  });
});
