import { prerender } from 'react-dom/static';
import { beforeEach, expect, it, vi } from 'vitest';

import Layout from '@/app/app/virtual-lab/[virtualLabId]/[projectId]/layout';

import type { ReactNode } from 'react';

const api = vi.hoisted(() => ({
  getProject: vi.fn(),
  getUserGroups: vi.fn(),
  getVirtualLab: vi.fn(),
  activateEnrolment: vi.fn(),
}));

vi.mock('next/server', () => ({ connection: async () => undefined }));
vi.mock('next/navigation', () => ({
  RedirectType: { replace: 'replace' },
  redirect: (url: string) => {
    throw new Error(`redirected to ${url}`);
  },
  useParams: () => ({ virtualLabId: 'lab', projectId: 'project' }),
}));
vi.mock('@/api/virtual-lab-svc/queries/project', () => ({ getProject: api.getProject }));
vi.mock('@/api/virtual-lab-svc/queries/user', () => ({ getUserGroups: api.getUserGroups }));
vi.mock('@/api/virtual-lab-svc/queries/virtual-lab', () => ({ getVirtualLab: api.getVirtualLab }));
vi.mock('@/api/virtual-lab-svc/queries/course', () => ({
  activateEnrolment: api.activateEnrolment,
}));
vi.mock('@/features/shared-links/server', () => ({ resolveSharedLinkRedirect: vi.fn() }));
vi.mock('@/features/learn/walkthroughs/components/pinned-walkthrough', () => ({
  PinnedWalkthrough: () => null,
}));
vi.mock('@/features/page-skeletons/components/project-page-skeleton', () => ({
  ProjectPageSkeleton: () => null,
}));
vi.mock('@/ui/layouts/project-root-layout', () => ({
  ProjectAccess: ({ children }: { children: ReactNode }) => children,
  ProjectRootLayout: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('@/ui/segments/ai/container', () => ({ Container: () => null }));
vi.mock('@/ui/segments/workspaces/project-toolbar', () => ({ ProjectToolbar: () => null }));
vi.mock('@/ui/segments/workspaces/space-manager', () => ({ SpaceManagerContainer: () => null }));

const PAST = '2000-01-01T00:00:00Z';
const FUTURE = '2999-01-01T00:00:00Z';

const setUp = ({ startDate, role = 'member' }: { startDate: string | null; role?: string }) => {
  api.getUserGroups.mockResolvedValue({
    data: {
      groups: [
        { name: `vlab/lab/${role}`, group_type: 'vlab', virtual_lab_id: 'lab', role },
        {
          name: 'proj/lab/project/waitlisted',
          group_type: 'project',
          virtual_lab_id: 'lab',
          project_id: 'project',
          role: 'waitlisted',
        },
      ],
    },
  });
  api.getVirtualLab.mockResolvedValue({
    id: 'lab',
    course: { id: 'course', start_date: startDate },
  });
};

const openProject = async () => {
  const errors: unknown[] = [];
  const { prelude } = await prerender(
    <Layout params={Promise.resolve({ virtualLabId: 'lab', projectId: 'project' })}>
      <p>project page</p>
    </Layout>,
    { onError: (error) => void errors.push(error) }
  );
  if (errors.length > 0) throw errors[0];
  return new Response(prelude).text();
};

beforeEach(() => {
  vi.clearAllMocks();
  api.getProject.mockResolvedValue({ id: 'project', name: 'My course', is_waitlisted: true });
});

it.each([
  ['before the course starts', FUTURE],
  ['when the course has no start date', null],
])('shows a waitlisted student the not-started page %s', async (_, startDate) => {
  setUp({ startDate });
  const html = await openProject();

  expect(html).toContain('Course not started yet');
  expect(html).toContain('My course');
  expect(html).not.toContain('project page');
  expect(api.activateEnrolment).not.toHaveBeenCalled();
});

it('activates the enrolment and opens the project once the course has started', async () => {
  setUp({ startDate: PAST });
  const html = await openProject();

  expect(html).toContain('project page');
  expect(html).not.toContain('Course not started yet');
  expect(api.activateEnrolment).toHaveBeenCalledExactlyOnceWith('course');
});

it('opens the project for a lab admin before the course starts', async () => {
  setUp({ startDate: FUTURE, role: 'admin' });
  const html = await openProject();

  expect(html).toContain('project page');
  expect(api.activateEnrolment).not.toHaveBeenCalled();
});
