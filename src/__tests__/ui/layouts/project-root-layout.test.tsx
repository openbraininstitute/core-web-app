import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useIsProjectLetIn } from '@/ui/hooks/use-project-let-in';
import { ProjectAccess, ProjectRootLayout } from '@/ui/layouts/project-root-layout';

const access = vi.hoisted(() => ({ hasWorkspaceAccess: true }));
const redirect = vi.hoisted(() =>
  vi.fn(() => {
    throw new Error('NEXT_REDIRECT');
  })
);

vi.mock('next/navigation', () => ({
  redirect,
  useParams: () => ({ virtualLabId: 'lab', projectId: 'project' }),
}));
vi.mock('@/hooks/use-user-membership', () => ({
  useSuspenseWorkspaceAccessControl: () => ({
    error: null,
    hasWorkspaceAccess: access.hasWorkspaceAccess,
  }),
}));
vi.mock('@/features/feature-flags', () => ({
  aiButtonFlag: { key: 'ai-button' },
  useFlag: () => false,
}));
vi.mock('@/ui/segments/ai/hooks', () => ({ usePanelState: () => ({ isCollapsed: true }) }));
vi.mock('@/ui/segments/app-setup/discover-app', () => ({
  projectTour: 'workspace-project',
  useNextStepOnboarding: () => {},
}));

function Menu() {
  return <nav data-testid="top-menu" data-let-in={useIsProjectLetIn()} />;
}

const menu = <Menu />;
const letIn = () => screen.getByTestId('top-menu').dataset.letIn;

describe('ProjectRootLayout', () => {
  beforeEach(() => {
    access.hasWorkspaceAccess = true;
    redirect.mockClear();
  });

  it('holds the top menu back while the project is not let in yet', () => {
    render(<ProjectRootLayout>{menu}</ProjectRootLayout>);
    expect(letIn()).toBe('false');
  });

  it('counts as let in outside the project layout', () => {
    render(menu);
    expect(letIn()).toBe('true');
  });

  it('lets the top menu in once the user is let into the project', () => {
    render(
      <ProjectRootLayout>
        {menu}
        <ProjectAccess>
          <main data-testid="page" />
        </ProjectAccess>
      </ProjectRootLayout>
    );
    expect(screen.getByTestId('page')).toBeTruthy();
    expect(letIn()).toBe('true');
  });

  it('never lets the top menu in for a user sent to the forbidden page', () => {
    access.hasWorkspaceAccess = false;
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() =>
      render(
        <ProjectRootLayout>
          {menu}
          <ProjectAccess>
            <main data-testid="page" />
          </ProjectAccess>
        </ProjectRootLayout>
      )
    ).toThrow('NEXT_REDIRECT');
    expect(redirect).toHaveBeenCalledWith('/app/virtual-lab/forbidden');
  });
});
