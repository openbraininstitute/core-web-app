import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { deriveCapabilities } from '@/admin/capabilities/derive';
import {
  ACCOUNTING_ADMIN_GROUP,
  VLAB_ADMIN_GROUP,
  VLAB_MAINTAINER_GROUP,
  WILDCARD_ADMIN_GROUP,
} from '@/admin/capabilities/registry';
import { VlabHub } from '@/admin/sections/virtual-lab/ui/vlab-hub';
import { CapabilitiesProvider } from '@/admin/shell/capability-gate';

const api = vi.hoisted(() => ({
  getLab: vi.fn(),
  listAllLabProjects: vi.fn(),
  getAccount: vi.fn(),
  listAllProjectAccounts: vi.fn(),
  listJobs: vi.fn(),
  setAccountEnabled: vi.fn(),
}));

vi.mock('@/admin/sections/virtual-lab/api/admin', async (original) => ({
  ...(await original()),
  getLab: api.getLab,
  listAllLabProjects: api.listAllLabProjects,
}));
vi.mock('@/admin/sections/accounting/api', async (original) => ({
  ...(await original()),
  getAccount: api.getAccount,
  listAllProjectAccounts: api.listAllProjectAccounts,
  listJobs: api.listJobs,
  setAccountEnabled: api.setAccountEnabled,
}));
vi.mock('next/navigation', () => ({
  usePathname: () => '/app/admin/virtual-labs/lab-1',
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('@/components/notification', () => ({
  useAppNotification: () => ({ success: vi.fn(), error: vi.fn() }),
}));

const STAMP = '2026-12-01T10:00:00Z';

beforeEach(() => {
  vi.clearAllMocks();
  api.getLab.mockResolvedValue({
    id: 'lab-1',
    name: 'Blue lab',
    description: '',
    reference_email: null,
    email_verified: false,
    entity: 'EPFL',
    compute_cell: 'cell_a',
    created_at: STAMP,
    updated_at: null,
    projects_count: 1,
    course: null,
    owner_id: 'user-1',
    deleted: false,
    deleted_at: null,
    deleted_by: null,
  });
  api.listAllLabProjects.mockResolvedValue([]);
  api.getAccount.mockResolvedValue({
    id: 'lab-1',
    name: 'Blue lab',
    balance: '100.00',
    enabled: true,
    account_type: 'vlab',
    parent_id: null,
    created_at: STAMP,
    updated_at: STAMP,
  });
  api.listAllProjectAccounts.mockResolvedValue([]);
  api.listJobs.mockResolvedValue({ data: [], pagination: { total: 0 } });
});

function renderLabPage(groups: string[], searchParams = '') {
  return render(
    <NuqsTestingAdapter searchParams={searchParams} hasMemory>
      <CapabilitiesProvider value={deriveCapabilities(groups)}>
        <QueryClientProvider
          client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
        >
          <VlabHub vlabId="lab-1" />
        </QueryClientProvider>
      </CapabilitiesProvider>
    </NuqsTestingAdapter>
  );
}

const openMore = async () => {
  fireEvent.keyDown(await screen.findByRole('button', { name: 'More' }), { key: 'Enter' });
  return screen.findByRole('menu');
};

describe('the lab page header', () => {
  it('gives a lab and accounting admin Edit, and the rest under More', async () => {
    renderLabPage([VLAB_ADMIN_GROUP, ACCOUNTING_ADMIN_GROUP]);

    expect(await screen.findByRole('button', { name: 'Edit' })).toBeInTheDocument();
    const menu = await openMore();
    await waitFor(() =>
      expect(
        within(menu)
          .getAllByRole('menuitem')
          .map((item) => item.textContent)
      ).toEqual(['Change compute cell', 'Disable account', 'Delete'])
    );
  });

  it('disables the lab account after a confirm', async () => {
    api.setAccountEnabled.mockResolvedValue({ accounts: [], open_job_ids: [] });
    renderLabPage([VLAB_ADMIN_GROUP, ACCOUNTING_ADMIN_GROUP]);

    const menu = await openMore();
    fireEvent.click(await within(menu).findByRole('menuitem', { name: 'Disable account' }));
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText('No jobs are open on it.')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Disable account' }));

    await waitFor(() =>
      expect(api.setAccountEnabled).toHaveBeenCalledWith('lab-1', { enabled: false })
    );
  });

  it("doesn't offer a wildcard admin, who can read accounting but not write it, the account switch", async () => {
    renderLabPage([VLAB_ADMIN_GROUP, WILDCARD_ADMIN_GROUP]);

    const menu = await openMore();
    expect(within(menu).queryByRole('menuitem', { name: 'Disable account' })).toBeNull();
  });

  it('gives a maintainer no actions', async () => {
    renderLabPage([VLAB_MAINTAINER_GROUP]);

    expect(await screen.findByRole('heading', { name: 'Blue lab' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'More' })).toBeNull();
  });
});
