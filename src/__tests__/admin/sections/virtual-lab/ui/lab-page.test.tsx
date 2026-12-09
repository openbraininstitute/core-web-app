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

import type { UrlUpdateEvent } from 'nuqs/adapters/testing';

const api = vi.hoisted(() => ({
  getLab: vi.fn(),
  listAllLabProjects: vi.fn(),
  getAccount: vi.fn(),
  listAllProjectAccounts: vi.fn(),
  listJobs: vi.fn(),
  getJob: vi.fn(),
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
  getJob: api.getJob,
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
  const updates: UrlUpdateEvent[] = [];
  render(
    <NuqsTestingAdapter
      searchParams={searchParams}
      hasMemory
      onUrlUpdate={(event) => updates.push(event)}
    >
      <CapabilitiesProvider value={deriveCapabilities(groups)}>
        <QueryClientProvider
          client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
        >
          <VlabHub vlabId="lab-1" />
        </QueryClientProvider>
      </CapabilitiesProvider>
    </NuqsTestingAdapter>
  );
  return { lastUrl: () => updates.at(-1)?.searchParams.toString() };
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

const JOB = {
  id: 'job-1',
  group_id: null,
  vlab_id: 'lab-1',
  proj_id: 'ca1',
  name: 'Long simulation',
  user_id: 'user-1',
  service_type: 'longrun',
  service_subtype: 'small-circuit-sim',
  created_at: STAMP,
  updated_at: STAMP,
  reserved_at: STAMP,
  started_at: STAMP,
  last_alive_at: STAMP,
  last_charged_at: STAMP,
  finished_at: STAMP,
  cancelled_at: null,
  reservation_params: {},
  usage_params: {},
};

describe('the Usage tab', () => {
  beforeEach(() => {
    api.listAllLabProjects.mockResolvedValue([
      { id: 'ca1', name: 'CA1 microcircuit', deleted: false },
    ]);
    api.listJobs.mockResolvedValue({ data: [JOB], pagination: { total: 1 } });
    api.getJob.mockResolvedValue({
      ...JOB,
      journal: [],
      total_charged: '12.00',
      total_refunded: '0.00',
      remaining_reservation: '0.00',
    });
  });

  it("lists the jobs a held amount links to: the project's open ones", async () => {
    renderLabPage([VLAB_ADMIN_GROUP, ACCOUNTING_ADMIN_GROUP], '?tab=usage&project=ca1&status=open');

    await waitFor(() =>
      expect(api.listJobs).toHaveBeenCalledWith(
        expect.objectContaining({ vlab_id: 'lab-1', proj_id: 'ca1', status: 'open' }),
        expect.anything()
      )
    );
  });

  it('opens a job in a drawer that links to its own page', async () => {
    const { lastUrl } = renderLabPage([VLAB_ADMIN_GROUP, ACCOUNTING_ADMIN_GROUP], '?tab=usage');

    const name = await screen.findByRole('link', { name: 'Long simulation' });
    expect(name).toHaveAttribute('href', '/app/admin/accounting/usage/job-1');
    fireEvent.click(name);

    const sheet = await screen.findByTestId('sheet');
    expect(within(sheet).getByText('Open the job page').closest('a')).toHaveAttribute(
      'href',
      '/app/admin/accounting/usage/job-1'
    );
    expect(await within(sheet).findByRole('button', { name: 'Refund' })).toBeInTheDocument();
    await waitFor(() => expect(lastUrl()).toBe('tab=usage&job=job-1'));
  });

  it("isn't there without accounting access", async () => {
    renderLabPage([VLAB_ADMIN_GROUP]);

    expect(await screen.findByRole('tab', { name: 'Billing' })).toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Usage' })).toBeNull();
  });
});
