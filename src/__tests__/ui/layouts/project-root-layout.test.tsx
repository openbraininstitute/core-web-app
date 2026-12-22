import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useIsProjectAccessGranted } from '@/ui/hooks/use-project-access';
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
  return <nav data-testid="top-menu" data-access-granted={useIsProjectAccessGranted()} />;
}

const menu = <Menu />;
const accessGranted = () => screen.getByTestId('top-menu').dataset.accessGranted;

describe('ProjectRootLayout', () => {
  beforeEach(() => {
    access.hasWorkspaceAccess = true;
    redirect.mockClear();
  });

  it('denies the top menu project access until the access check passes', () => {
    render(<ProjectRootLayout>{menu}</ProjectRootLayout>);
    expect(accessGranted()).toBe('false');
  });

  it('grants access outside the project layout', () => {
    render(menu);
    expect(accessGranted()).toBe('true');
  });

  it('grants the top menu project access once the access check passes', () => {
    render(
      <ProjectRootLayout>
        {menu}
        <ProjectAccess>
          <main data-testid="page" />
        </ProjectAccess>
      </ProjectRootLayout>
    );
    expect(screen.getByTestId('page')).toBeTruthy();
    expect(accessGranted()).toBe('true');
  });

  it('redirects a user without access to the forbidden page', () => {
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
