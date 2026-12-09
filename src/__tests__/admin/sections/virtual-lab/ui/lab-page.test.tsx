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
  listSubscriptions: vi.fn(),
  listLabDiscounts: vi.fn(),
  listDiscounts: vi.fn(),
  listPrices: vi.fn(),
  getAccount: vi.fn(),
  listAllProjectAccounts: vi.fn(),
  listJobs: vi.fn(),
  getJob: vi.fn(),
  listJournal: vi.fn(),
  findReserveId: vi.fn(),
  setAccountEnabled: vi.fn(),
}));

vi.mock('@/admin/sections/virtual-lab/api/admin', async (original) => ({
  ...(await original()),
  getLab: api.getLab,
  listAllLabProjects: api.listAllLabProjects,
  listSubscriptions: api.listSubscriptions,
}));
vi.mock('@/admin/sections/accounting/api', async (original) => ({
  ...(await original()),
  getAccount: api.getAccount,
  listLabDiscounts: api.listLabDiscounts,
  listDiscounts: api.listDiscounts,
  listPrices: api.listPrices,
  listAllProjectAccounts: api.listAllProjectAccounts,
  listJobs: api.listJobs,
  getJob: api.getJob,
  listJournal: api.listJournal,
  findReserveId: api.findReserveId,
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
  api.listJournal.mockResolvedValue({ data: [], pagination: { total: 0 } });
  api.listSubscriptions.mockResolvedValue({ data: [], pagination: { total: 0 } });
  api.listLabDiscounts.mockResolvedValue({ data: [], pagination: { total: 0 } });
  api.listDiscounts.mockResolvedValue({ data: [], pagination: { total: 0 } });
  api.listPrices.mockResolvedValue({ data: [], pagination: { total: 0 } });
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

const TOP_UP = {
  id: 41,
  transaction_datetime: STAMP,
  transaction_type: 'top-up',
  job_id: null,
  price_id: null,
  discount_id: null,
  properties: null,
  ledgers: [
    { id: 1, account_id: 'sys', account_name: 'system', account_type: 'sys', amount: '-50.00' },
    { id: 2, account_id: 'lab-1', account_name: 'Blue lab', account_type: 'vlab', amount: '50.00' },
  ],
};

describe('the Journal tab', () => {
  const ADMIN = [VLAB_ADMIN_GROUP, ACCOUNTING_ADMIN_GROUP];

  beforeEach(() => {
    api.listAllLabProjects.mockResolvedValue([
      { id: 'ca1', name: 'CA1 microcircuit', deleted: false },
    ]);
  });

  it("starts on the lab account's movements, named for the lab", async () => {
    api.listJournal.mockResolvedValue({ data: [TOP_UP], pagination: { total: 1 } });
    renderLabPage(ADMIN, '?tab=journal');

    expect(await screen.findByRole('button', { name: 'Top up' })).toBeInTheDocument();
    expect(screen.getAllByText('Lab account')).toHaveLength(2);
    expect(screen.getByText('System')).toBeInTheDocument();
    expect(api.listJournal).toHaveBeenCalledWith(
      expect.objectContaining({ account_id: 'lab-1' }),
      expect.anything()
    );
  });

  it("lists a project's reserve once accounting names it", async () => {
    api.findReserveId.mockResolvedValue('rsv-1');
    renderLabPage(ADMIN, '?tab=journal&account=ca1&side=reserve');

    await waitFor(() =>
      expect(api.listJournal).toHaveBeenCalledWith(
        expect.objectContaining({ account_id: 'rsv-1' }),
        expect.anything()
      )
    );
    expect(api.findReserveId).toHaveBeenCalledWith('ca1', expect.anything());
  });

  it('says so when a project never reserved', async () => {
    api.findReserveId.mockResolvedValue(null);
    renderLabPage(ADMIN, '?tab=journal&account=ca1&side=reserve');

    expect(
      await screen.findByText(
        'This project has never held credits for a job, so its reserve has no movements.'
      )
    ).toBeInTheDocument();
  });

  it('opens a movement in a drawer and drops an entry link it cannot open', async () => {
    api.listJournal.mockResolvedValue({ data: [TOP_UP], pagination: { total: 1 } });
    const { lastUrl } = renderLabPage(ADMIN, '?tab=journal&entry=99');

    await waitFor(() => expect(lastUrl()).toBe('tab=journal'));
    fireEvent.click(await screen.findByRole('button', { name: 'Top up' }));

    const sheet = await screen.findByTestId('sheet');
    expect(within(sheet).getByText('Journal entry #41')).toBeInTheDocument();
    await waitFor(() => expect(lastUrl()).toBe('tab=journal&entry=41'));
  });

  it("shows the lab account's last movements on the overview", async () => {
    api.listJournal.mockResolvedValue({ data: [TOP_UP], pagination: { total: 1 } });
    renderLabPage(ADMIN);

    const recent = await screen.findByRole('region', {
      name: 'Recent activity on the lab account',
    });
    expect(await within(recent).findByText('Top up')).toBeInTheDocument();
    expect(within(recent).getByRole('link', { name: 'Open the journal' })).toHaveAttribute(
      'href',
      '/app/admin/virtual-labs/lab-1?tab=journal'
    );
  });
});

describe('the plan and discount', () => {
  it('shows the active plan and the discount accounting applies now', async () => {
    api.listSubscriptions.mockResolvedValue({
      data: [
        {
          id: 's1',
          status: 'active',
          current_period_start: '2026-11-01T00:00:00Z',
          current_period_end: '2027-11-01T00:00:00Z',
          type: 'PAID',
          user_id: 'user-1',
          virtual_lab_id: 'lab-1',
          tier: 'PRO',
        },
      ],
      pagination: { total: 1 },
    });
    api.listLabDiscounts.mockResolvedValue({
      data: [
        {
          id: 1,
          vlab_id: 'lab-1',
          discount: '0.5',
          valid_from: '2026-11-01T00:00:00Z',
          valid_to: '2099-11-01T00:00:00Z',
        },
      ],
      pagination: { total: 1 },
    });
    renderLabPage([VLAB_ADMIN_GROUP, ACCOUNTING_ADMIN_GROUP]);

    expect(await screen.findByText(/^Pro, current period ends/)).toBeInTheDocument();
    expect(api.listSubscriptions).toHaveBeenCalledWith(
      expect.objectContaining({ virtual_lab_id: 'lab-1', status: 'active' }),
      expect.anything()
    );
    expect(await screen.findByText(/^50% until/)).toBeInTheDocument();
  });

  it("adds the lab's discounts and own prices to Billing for accounting admins", async () => {
    renderLabPage([VLAB_ADMIN_GROUP, ACCOUNTING_ADMIN_GROUP], '?tab=billing');

    expect(await screen.findByRole('heading', { name: 'Discounts' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Own prices' })).toBeInTheDocument();
    await waitFor(() =>
      expect(api.listPrices).toHaveBeenCalledWith(
        expect.objectContaining({ vlab_id: 'lab-1' }),
        expect.anything()
      )
    );
  });

  it('leaves them out without accounting access', async () => {
    renderLabPage([VLAB_ADMIN_GROUP], '?tab=billing');

    expect(await screen.findByRole('heading', { name: 'Payments' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Discounts' })).toBeNull();
    expect(screen.queryByText('Discount')).toBeNull();
  });
});

describe('switching tabs', () => {
  it("clears the Billing grids' pages", async () => {
    const { lastUrl } = renderLabPage(
      [VLAB_ADMIN_GROUP, ACCOUNTING_ADMIN_GROUP],
      '?tab=billing&payments-page=2&discounts-page=3&prices-sort=id'
    );

    fireEvent.mouseDown(await screen.findByRole('tab', { name: 'Usage' }), { button: 0 });
    await waitFor(() => expect(lastUrl()).toBe('tab=usage'));
  });
});
