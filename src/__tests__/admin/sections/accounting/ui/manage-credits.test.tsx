import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { deriveCapabilities } from '@/admin/capabilities/derive';
import { ACCOUNTING_ADMIN_GROUP, WILDCARD_ADMIN_GROUP } from '@/admin/capabilities/registry';
import { creditAccounts } from '@/admin/sections/accounting/helpers';
import { ManageCredits } from '@/admin/sections/accounting/ui/manage-credits';
import { CapabilitiesProvider } from '@/admin/shell/capability-gate';

const api = vi.hoisted(() => ({
  topUp: vi.fn(),
  grantBudget: vi.fn(),
  assignBudget: vi.fn(),
  reverseBudget: vi.fn(),
  moveBudget: vi.fn(),
  depleteProject: vi.fn(),
  depleteVlab: vi.fn(),
}));

vi.mock('@/admin/sections/accounting/api', () => api);
vi.mock('@/components/notification', () => ({
  useAppNotification: () => ({ success: vi.fn(), error: vi.fn() }),
}));

const STAMP = '2026-12-01T10:00:00Z';
const ACCOUNTS = creditAccounts(
  {
    id: 'lab-1',
    name: 'Blue lab',
    balance: '4200.00',
    enabled: true,
    created_at: STAMP,
    updated_at: STAMP,
  },
  [
    {
      id: 'ca1',
      vlab_id: 'lab-1',
      name: 'ca1',
      balance: '500.00',
      reservation: '40.00',
      enabled: true,
      created_at: STAMP,
      updated_at: STAMP,
    },
  ],
  new Map([['ca1', { name: 'CA1 microcircuit', deleted: false }]])
);

beforeEach(() => {
  vi.clearAllMocks();
  for (const write of Object.values(api)) write.mockResolvedValue(null);
});

const renderManage = (preselect?: string, groups = [ACCOUNTING_ADMIN_GROUP]) =>
  render(
    <CapabilitiesProvider value={deriveCapabilities(groups)}>
      <QueryClientProvider client={new QueryClient()}>
        <ManageCredits accounts={ACCOUNTS} labName="Blue lab" preselect={preselect} />
      </QueryClientProvider>
    </CapabilitiesProvider>
  );

const openDialog = async () => {
  fireEvent.click(screen.getByRole('button', { name: 'Manage credits' }));
  return screen.findByRole('dialog');
};

describe('ManageCredits', () => {
  it("adds credits to a project page's own project", async () => {
    renderManage('ca1');
    const dialog = await openDialog();

    fireEvent.change(within(dialog).getByRole('spinbutton'), { target: { value: '1000' } });
    fireEvent.click(
      await within(dialog).findByRole('button', { name: 'Add 1,000 to CA1 microcircuit' })
    );

    await waitFor(() =>
      expect(api.grantBudget).toHaveBeenCalledWith({ proj_id: 'ca1', amount: '1000' })
    );
  });

  it('takes back a whole project, saying its held credits stay', async () => {
    renderManage('ca1');
    const dialog = await openDialog();

    fireEvent.click(within(dialog).getByText('Take back'));
    expect(
      await within(dialog).findByText(/Its 40 held for running jobs stays/)
    ).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Take back 500' }));

    await waitFor(() => expect(api.depleteProject).toHaveBeenCalledWith({ proj_id: 'ca1' }));
  });

  it("takes back the whole lab only once the lab's name is typed", async () => {
    renderManage();
    const dialog = await openDialog();

    fireEvent.click(within(dialog).getByText('Take back'));
    fireEvent.mouseDown(within(dialog).getByRole('combobox'));
    fireEvent.click(await screen.findByTitle('The whole lab and its enabled projects'));
    const button = await within(dialog).findByRole('button', { name: 'Take back 4,700' });

    fireEvent.click(button);
    expect(await within(dialog).findByText("That isn't the lab's name")).toBeInTheDocument();
    expect(api.depleteVlab).not.toHaveBeenCalled();

    fireEvent.change(within(dialog).getByLabelText("Type the lab's name to confirm"), {
      target: { value: 'Blue lab' },
    });
    fireEvent.click(button);
    await waitFor(() => expect(api.depleteVlab).toHaveBeenCalledWith({ vlab_id: 'lab-1' }));
  });

  it("isn't offered to a wildcard admin, who can't move credits", () => {
    renderManage(undefined, [WILDCARD_ADMIN_GROUP]);
    expect(screen.queryByRole('button', { name: 'Manage credits' })).toBeNull();
  });
});
