import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { deriveCapabilities } from '@/admin/capabilities/derive';
import { ACCOUNTING_ADMIN_GROUP } from '@/admin/capabilities/registry';
import { LabCredits } from '@/admin/sections/accounting/ui/lab-credits';
import { CapabilitiesProvider } from '@/admin/shell/capability-gate';
import { ApiError } from '@/api/error';

const api = vi.hoisted(() => ({
  getAccount: vi.fn(),
  listAllProjectAccounts: vi.fn(),
  listAllLabProjects: vi.fn(),
  listJobs: vi.fn(),
  setAccountEnabled: vi.fn(),
  findReserveId: vi.fn(),
}));

vi.mock('@/admin/sections/accounting/api', () => api);
vi.mock('@/admin/sections/virtual-lab/api/admin', () => ({
  listAllLabProjects: api.listAllLabProjects,
}));
vi.mock('next/navigation', () => ({ usePathname: () => '/app/admin/virtual-labs/lab-1' }));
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
  api.getAccount.mockResolvedValue({
    ...account('lab-1', '4200.00'),
    account_type: 'vlab',
    parent_id: null,
  });
  api.listAllProjectAccounts.mockResolvedValue([
    account('ca1', '5100.00', '700.00'),
    account('old', '0.00'),
  ]);
  api.listAllLabProjects.mockResolvedValue([
    { id: 'ca1', name: 'CA1 microcircuit', deleted: false },
    { id: 'old', name: 'Old study', deleted: true },
  ]);
  api.listJobs.mockResolvedValue({
    data: [{ id: 'job-1', name: 'Long simulation' }],
    pagination: { total: 1 },
  });
});

const renderCredits = (groups = [ACCOUNTING_ADMIN_GROUP], readOnly = false) =>
  render(
    <CapabilitiesProvider value={deriveCapabilities(groups)}>
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <LabCredits vlabId="lab-1" labName="Blue lab" readOnly={readOnly} />
      </QueryClientProvider>
    </CapabilitiesProvider>
  );

describe('LabCredits', () => {
  it('shows the total and every account, named as the platform names it', async () => {
    renderCredits();
    const card = await screen.findByTestId('lab-credits');

    expect(within(card).getByText('10,000')).toBeInTheDocument();
    const rows = within(card).getAllByRole('row').slice(1);
    expect(rows.map((row) => within(row).getAllByRole('cell')[0].textContent)).toEqual([
      'Lab account',
      'CA1 microcircuit',
    ]);
    expect(
      within(card).getByRole('button', { name: '1 deleted project holds no credits' })
    ).toBeInTheDocument();
  });

  it("links a project's held credits to its open jobs", async () => {
    renderCredits();

    expect(await screen.findByRole('link', { name: '700' })).toHaveAttribute(
      'href',
      '/app/admin/virtual-labs/lab-1?tab=usage&project=ca1&status=open'
    );
  });

  it('lists a deleted project that holds nothing once asked', async () => {
    renderCredits();
    fireEvent.click(
      await screen.findByRole('button', { name: '1 deleted project holds no credits' })
    );

    expect(screen.getByText('Old study')).toBeInTheDocument();
    expect(screen.getByText('Deleted')).toBeInTheDocument();
  });

  it("offers no credit or status change on a deleted lab's card", async () => {
    renderCredits([ACCOUNTING_ADMIN_GROUP], true);
    const card = await screen.findByTestId('lab-credits');

    expect(within(card).queryByRole('button', { name: 'Manage credits' })).not.toBeInTheDocument();
    fireEvent.keyDown(within(card).getByRole('button', { name: 'Actions for CA1 microcircuit' }), {
      key: 'Enter',
    });
    expect(await screen.findByRole('menuitem', { name: 'Copy account id' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Disable account' })).not.toBeInTheDocument();
  });

  it('says so when accounting has no account for the lab', async () => {
    api.getAccount.mockRejectedValue(new ApiError('Not found', { status: 404 }));
    renderCredits();

    expect(await screen.findByText('No credits account for this lab.')).toBeInTheDocument();
  });

  it('disables a project after showing the jobs that stay open', async () => {
    api.setAccountEnabled.mockResolvedValue({ accounts: [], open_job_ids: [] });
    renderCredits();

    fireEvent.keyDown(await screen.findByRole('button', { name: 'Actions for CA1 microcircuit' }), {
      key: 'Enter',
    });
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Disable account' }));
    const dialog = await screen.findByRole('dialog');

    expect(
      await within(dialog).findByRole('link', { name: 'Long simulation' })
    ).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Disable account' }));

    await waitFor(() =>
      expect(api.setAccountEnabled).toHaveBeenCalledWith('ca1', { enabled: false })
    );
    expect(api.listJobs).toHaveBeenCalledWith(
      expect.objectContaining({ proj_id: 'ca1', status: 'open' }),
      expect.anything()
    );
  });
});
