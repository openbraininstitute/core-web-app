import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import {
  useWorkspaceConfigurationClickEvent,
  WorkspaceActions,
} from '@/ui/segments/workspaces/space-manager/event';
import { SpaceSwitcher } from '@/ui/segments/workspaces/space-switcher';
import { closeSpaceSwitcher } from '@/ui/segments/workspaces/space-switcher/event';

const breakpoint = vi.hoisted(() => ({ value: 'l' }));

const VLAB = '11111111-1111-1111-1111-111111111111';
const PROJECT = '22222222-2222-2222-2222-222222222222';

vi.mock('next/navigation', () => ({
  usePathname: () => `/app/virtual-lab/${VLAB}/${PROJECT}`,
  useParams: () => ({ virtualLabId: VLAB, projectId: PROJECT }),
}));
vi.mock('next-auth/react', () => ({
  useSession: () => ({ status: 'authenticated', data: null }),
}));
vi.mock('@/api/virtual-lab-svc/queries/virtual-lab', () => ({
  getSelfVirtualLab: async () => ({ data: { id: VLAB } }),
  listVirtualLabs: async () => ({ data: [{ id: VLAB, name: 'My lab' }] }),
}));
vi.mock('@/api/virtual-lab-svc/queries/project', () => ({
  getProject: async () => ({ id: PROJECT, name: 'My project' }),
  listProjects: async () => ({ data: [{ id: PROJECT, name: 'My project' }] }),
}));
vi.mock('@/api/virtual-lab-svc/queries/user', () => ({
  getUserProfile: async () => ({ profile: { first_name: 'A', last_name: 'B' } }),
}));
vi.mock('@/ui/segments/workspaces/space-switcher/item', () => ({ Item: () => null }));
vi.mock('@/ui/hooks/create-break-point', () => ({ useDefaultBreakpoint: () => breakpoint.value }));

const onPanel = vi.fn();

function Panel() {
  useWorkspaceConfigurationClickEvent((event) => onPanel(event.detail.on && event.detail.type));
  return null;
}

afterEach(() => {
  onPanel.mockClear();
  breakpoint.value = 'l';
});

it.each([
  ['current-virtual-lab-name', WorkspaceActions.VirtualLabConfiguration],
  ['current-project-name', WorkspaceActions.ProjectPreview],
])('%s opens the dropdown and its panel, and the chevron closes both', async (name, panel) => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SpaceSwitcher className="" />
      <Panel />
    </QueryClientProvider>
  );
  const button = await screen.findByTestId(name);
  expect(button).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByTestId('toggle-workspace-panel')).toBeNull();

  fireEvent.click(button);
  expect(button).toHaveAttribute('aria-expanded', 'true');
  expect(onPanel).toHaveBeenLastCalledWith(panel);

  fireEvent.click(screen.getByTestId('toggle-workspace-panel'));
  await waitFor(() => expect(screen.queryByTestId('toggle-workspace-panel')).toBeNull());
  expect(button).toHaveAttribute('aria-expanded', 'false');
  expect(onPanel).toHaveBeenLastCalledWith(false);
});

it('on a phone, the project name opens only the dropdown', async () => {
  breakpoint.value = 'mobile';
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SpaceSwitcher className="" />
      <Panel />
    </QueryClientProvider>
  );
  const button = await screen.findByTestId('current-project-name');
  fireEvent.click(button);
  expect(button).toHaveAttribute('aria-expanded', 'true');
  expect(onPanel).not.toHaveBeenCalledWith(WorkspaceActions.ProjectPreview);
});

it('shows the full project name on hover only when it is cut short', async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SpaceSwitcher className="" />
    </QueryClientProvider>
  );
  const button = await screen.findByTestId('current-project-name');
  fireEvent.focus(button);
  expect(screen.queryByRole('tooltip')).toBeNull();
  fireEvent.blur(button);

  vi.spyOn(button, 'scrollWidth', 'get').mockReturnValue(300);
  fireEvent.focus(button);
  expect(await screen.findByRole('tooltip')).toHaveTextContent('My project');
});

it('closes the dropdown and its panel when asked from elsewhere on the page', async () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SpaceSwitcher className="" />
      <Panel />
    </QueryClientProvider>
  );
  const button = await screen.findByTestId('current-project-name');
  fireEvent.click(button);
  expect(button).toHaveAttribute('aria-expanded', 'true');

  act(() => closeSpaceSwitcher());
  expect(button).toHaveAttribute('aria-expanded', 'false');
  expect(onPanel).toHaveBeenLastCalledWith(false);
});
