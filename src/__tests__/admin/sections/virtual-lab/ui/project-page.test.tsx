import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { deriveCapabilities } from '@/admin/capabilities/derive';
import { ACCOUNTING_ADMIN_GROUP, VLAB_ADMIN_GROUP } from '@/admin/capabilities/registry';
import { ProjectDetail } from '@/admin/sections/virtual-lab/ui/project-detail';
import { CapabilitiesProvider } from '@/admin/shell/capability-gate';

const api = vi.hoisted(() => ({
  getProject: vi.fn(),
  listAllLabProjects: vi.fn(),
  getAccount: vi.fn(),
  listAllProjectAccounts: vi.fn(),
  listJobs: vi.fn(),
  listJournal: vi.fn(),
  findReserveId: vi.fn(),
}));

vi.mock('@/admin/sections/virtual-lab/api/admin', async (original) => ({
  ...(await original()),
  getProject: api.getProject,
  listAllLabProjects: api.listAllLabProjects,
}));
vi.mock('@/admin/sections/accounting/api', async (original) => ({
  ...(await original()),
  getAccount: api.getAccount,
  listAllProjectAccounts: api.listAllProjectAccounts,
  listJobs: api.listJobs,
  listJournal: api.listJournal,
  findReserveId: api.findReserveId,
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/app/admin/projects/ca1',
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('@/components/notification', () => ({
  useAppNotification: () => ({ success: vi.fn(), error: vi.fn() }),
}));

const STAMP = '2026-12-01T10:00:00Z';
const account = (id: string, balance: string, reservation = '0.00', enabled = true) => ({
  id,
  vlab_id: 'lab-1',
  name: `accounting ${id}`,
  balance,
  reservation,
  enabled,
  created_at: STAMP,
  updated_at: STAMP,
});

beforeEach(() => {
  vi.clearAllMocks();
  api.getProject.mockResolvedValue({
    id: 'ca1',
    name: 'CA1 microcircuit',
    description: null,
    created_at: STAMP,
    updated_at: null,
    virtual_lab_id: 'lab-1',
    virtual_lab_name: 'Blue lab',
    owner_id: 'user-1',
    deleted: false,
    deleted_at: null,
    deleted_by: null,
  });
  api.listAllLabProjects.mockResolvedValue([
    { id: 'ca1', name: 'CA1 microcircuit', deleted: false },
  ]);
  api.getAccount.mockResolvedValue({
    ...account('lab-1', '4200.00'),
    account_type: 'vlab',
    parent_id: null,
  });
  api.listAllProjectAccounts.mockResolvedValue([account('ca1', '5100.00', '700.00')]);
  api.listJobs.mockResolvedValue({
    data: [{ id: 'job-1', name: 'Long simulation', started_at: STAMP }],
    pagination: { total: 1 },
  });
  api.listJournal.mockResolvedValue({ data: [], pagination: { total: 0 } });
});

function renderProjectPage(groups: string[], searchParams = '') {
  render(
    <NuqsTestingAdapter searchParams={searchParams} hasMemory>
      <CapabilitiesProvider value={deriveCapabilities(groups)}>
        <QueryClientProvider
          client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
        >
          <ProjectDetail projectId="ca1" />
        </QueryClientProvider>
      </CapabilitiesProvider>
    </NuqsTestingAdapter>
  );
}

const ADMIN = [VLAB_ADMIN_GROUP, ACCOUNTING_ADMIN_GROUP];

describe('the project page', () => {
  it('shows every page above it in the breadcrumb', async () => {
    renderProjectPage(ADMIN);

    expect(await screen.findByRole('link', { name: 'Virtual labs' })).toHaveAttribute(
      'href',
      '/app/admin/virtual-labs'
    );
    expect(screen.getAllByRole('link', { name: 'Blue lab' })[0]).toHaveAttribute(
      'href',
      '/app/admin/virtual-labs/lab-1'
    );
  });

  it("shows the project's credits, what the lab can still give, and its last jobs", async () => {
    renderProjectPage(ADMIN);

    const card = await screen.findByTestId('project-credits');
    await waitFor(() => expect(within(card).getByText('5,100')).toBeInTheDocument());
    expect(within(card).getByText('700').closest('a')).toHaveAttribute(
      'href',
      '/app/admin/projects/ca1?tab=usage&status=open'
    );
    expect(within(card).getByText('4,200')).toBeInTheDocument();
    expect(within(card).getByRole('button', { name: 'Manage credits' })).toBeInTheDocument();

    const recent = screen.getByRole('region', { name: 'Recent jobs' });
    expect(
      await within(recent).findByRole('link', { name: 'Long simulation' })
    ).toBeInTheDocument();
    expect(api.listJobs).toHaveBeenCalledWith(
      expect.objectContaining({ vlab_id: 'lab-1', proj_id: 'ca1', page_size: 5 }),
      expect.anything()
    );
  });

  it("blocks enabling a disabled project while its lab's account is disabled", async () => {
    api.getAccount.mockResolvedValue({
      ...account('lab-1', '4200.00', '0.00', false),
      account_type: 'vlab',
      parent_id: null,
    });
    api.listAllProjectAccounts.mockResolvedValue([account('ca1', '5100.00', '0.00', false)]);
    renderProjectPage(ADMIN);

    fireEvent.keyDown(await screen.findByRole('button', { name: 'More' }), { key: 'Enter' });
    const menu = await screen.findByRole('menu');
    const item = await within(menu).findByRole('menuitem', { name: 'Enable the lab first' });
    expect(item).toHaveAttribute('aria-disabled', 'true');
    expect(within(menu).getByRole('menuitem', { name: 'Delete' })).toBeInTheDocument();
  });

  it('lists only this project on Usage and Journal', async () => {
    renderProjectPage(ADMIN, '?tab=journal');

    await waitFor(() =>
      expect(api.listJournal).toHaveBeenCalledWith(
        expect.objectContaining({ account_id: 'ca1' }),
        expect.anything()
      )
    );
    expect(screen.queryByRole('combobox', { name: 'Account' })).toBeNull();
  });

  it('hides the money parts without accounting access', async () => {
    renderProjectPage([VLAB_ADMIN_GROUP]);

    expect(await screen.findByRole('tab', { name: 'Members' })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Usage' })).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Journal' })).toBeNull();
    expect(screen.queryByTestId('project-credits')).toBeNull();
    expect(api.getAccount).not.toHaveBeenCalled();
  });
});
