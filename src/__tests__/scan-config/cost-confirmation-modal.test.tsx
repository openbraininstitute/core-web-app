import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ObiOneTaskTypeDict } from '@/api/one/types/task';
import { CostConfirmationModal } from '@/features/scan-config/components/cost-confirmation-modal';

const failingIds = vi.hoisted(() => new Set<string>());

vi.mock('@/api/one/estimate', () => ({
  estimateTask: async ({ config_id }: { config_id: string }) => {
    if (failingIds.has(config_id)) throw new Error('No estimate');
    return { cost: 2 };
  },
}));

const ITEMS = [
  { id: 'a', name: 'Coordinate A' },
  { id: 'b', name: 'Coordinate B' },
];
const CONTEXT = { virtualLabId: 'lab', projectId: 'project' };

function renderCostWindow() {
  const onConfirm = vi.fn();
  const client = new QueryClient();
  const costWindow = (open: boolean) => (
    <QueryClientProvider client={client}>
      <CostConfirmationModal
        open={open}
        onClose={() => {}}
        onConfirm={onConfirm}
        items={ITEMS}
        taskType={ObiOneTaskTypeDict.CircuitSimulation}
        workflowLabel="simulations"
        context={CONTEXT}
      />
    </QueryClientProvider>
  );
  const { rerender } = render(costWindow(true));

  return { onConfirm, setOpen: (open: boolean) => rerender(costWindow(open)) };
}

const confirmButton = () => screen.getByTestId('scan-config-cost-confirm');
const findTotal = () => screen.findByTestId('scan-config-cost-total');
const toggleRow = (name: string) => fireEvent.click(screen.getByRole('checkbox', { name }));

describe('CostConfirmationModal', () => {
  afterEach(() => {
    failingIds.clear();
    onlineManager.setOnline(true);
  });

  it('blocks Confirm and shows no total while a checked row has no estimate', async () => {
    failingIds.add('b');
    renderCostWindow();

    expect(await findTotal()).toHaveTextContent(/^-- credits$/);
    expect(confirmButton()).toBeDisabled();
  });

  it('launches the other rows once the row without an estimate is unchecked', async () => {
    failingIds.add('b');
    const { onConfirm } = renderCostWindow();
    const total = await findTotal();

    toggleRow('Coordinate B');
    expect(total).toHaveTextContent(/^2 credits$/);
    fireEvent.click(confirmButton());
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith(['a']);

    toggleRow('Coordinate B');
    expect(confirmButton()).toBeDisabled();
  });

  it('asks for the estimates again when the window is opened again', async () => {
    failingIds.add('b');
    const { setOpen } = renderCostWindow();
    await findTotal();
    expect(confirmButton()).toBeDisabled();

    failingIds.clear();
    setOpen(false);
    await waitFor(() => expect(screen.queryByTestId('scan-config-cost-confirm')).toBeNull());
    setOpen(true);

    await waitFor(() => expect(confirmButton()).toBeEnabled());
    expect(await findTotal()).toHaveTextContent(/^4 credits$/);
  });

  it('blocks Confirm when no estimate could be loaded', () => {
    onlineManager.setOnline(false);
    renderCostWindow();

    expect(screen.queryByTestId('scan-config-cost-total')).toBeNull();
    expect(confirmButton()).toBeDisabled();
  });
});
