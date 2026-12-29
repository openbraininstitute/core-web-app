import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { FlagsProvider } from '@/features/feature-flags';
import { defaultFlags } from '@/features/feature-flags/config';
import { ProjectToolbar } from '@/ui/segments/workspaces/project-toolbar';

const VLAB = '11111111-1111-1111-1111-111111111111';
const PROJECT = '22222222-2222-2222-2222-222222222222';
const base = `/app/virtual-lab/${VLAB}/${PROJECT}`;

const query = vi.hoisted(() => ({ data: undefined as unknown }));
const route = vi.hoisted(() => ({ page: '/learn' }));

vi.mock('next/navigation', () => ({
  usePathname: () => `${base}${route.page}`,
  useParams: () => ({ virtualLabId: VLAB, projectId: PROJECT }),
}));
vi.mock('@tanstack/react-query', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-query')>()),
  useQuery: () => query,
}));
vi.mock('@/ui/segments/workspaces/space-switcher', () => ({ SpaceSwitcher: () => null }));
vi.mock('@/ui/segments/project/balance', () => ({ Wallet: () => null }));
vi.mock('@/ui/segments/feedbacks/feedback-modal', () => ({
  default: () => <div data-testid="feedback-modal-stub" />,
}));

const toolbar = (flags: Record<string, boolean> = {}) => (
  <QueryClientProvider client={new QueryClient()}>
    <FlagsProvider flags={{ ...defaultFlags, ...flags }}>
      <ProjectToolbar />
    </FlagsProvider>
  </QueryClientProvider>
);

function renderToolbar(flags: Record<string, boolean> = {}) {
  render(toolbar(flags));
}

const tabs = () => screen.getAllByRole('link').map((link) => link.textContent);

describe('ProjectToolbar', () => {
  beforeEach(() => {
    query.data = undefined;
    route.page = '/learn';
  });

  it('shows the sections in order, without Courses and Logbook', () => {
    renderToolbar();
    expect(tabs()).toEqual(['Home', 'Learn', 'Data', 'Workflows', 'Notebooks', 'Reports']);
    expect(screen.getByTestId('workspace-learn')).toHaveAttribute('href', `${base}/learn`);
  });

  it.each([
    ['', 'workspace-home'],
    ['/team', 'workspace-home'],
    ['/credits', 'workspace-home'],
    ['/activities', 'workspace-home'],
    ['/tutorials/some-tutorial', 'workspace-home'],
    ['/quick-access/some-group', 'workspace-home'],
    ['/ai-assistants/claude', 'workspace-home'],
    ['/learn', 'workspace-learn'],
    ['/data/view/cell-morphology/some-id/overview', 'workspace-explore-data'],
    ['/workflows/simulate/configure/circuit/some-id', 'workspace-workflows'],
    ['/notebooks/browse/analysis_notebook_template', 'workspace-notebooks'],
    ['/reports', 'workspace-reports'],
    ['/logbook', 'workspace-logbook'],
  ])('marks only the current tab on "%s"', (page, id) => {
    route.page = page;
    renderToolbar({ logbook: true });
    const current = screen.getAllByRole('link').filter((link) => link.ariaCurrent === 'page');
    expect(current).toEqual([screen.getByTestId(id)]);
  });

  it('is complete in the HTML of the server', () => {
    const html = document.createElement('div');
    html.innerHTML = renderToString(toolbar());
    renderToolbar();
    expect([...html.querySelectorAll('a')].map((link) => link.textContent)).toEqual(tabs());
    expect(html.querySelectorAll('button')).toHaveLength(screen.getAllByRole('button').length);
  });

  it('opens the feedback form from its button', async () => {
    renderToolbar();
    expect(screen.queryByTestId('feedback-modal-stub')).toBeNull();
    fireEvent.click(screen.getByTestId('workspace-feedbacks'));
    expect(await screen.findByTestId('feedback-modal-stub')).toBeInTheDocument();
  });

  it('shows Logbook after Reports while its flag is on', () => {
    renderToolbar({ logbook: true });
    expect(tabs().slice(-2)).toEqual(['Reports', 'Logbook']);
  });

  it("shows Courses to a lab admin on the course's template project", () => {
    query.data = {
      course: { template_project_id: PROJECT },
      data: { groups: [{ role: 'admin', virtual_lab_id: VLAB }] },
    };
    renderToolbar();
    expect(tabs()).toContain('Courses');
  });

  it('hides Courses from a lab member who is not an admin', () => {
    query.data = {
      course: { template_project_id: PROJECT },
      data: { groups: [{ role: 'member', virtual_lab_id: VLAB }] },
    };
    renderToolbar();
    expect(tabs()).not.toContain('Courses');
  });
});
