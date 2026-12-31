import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ObiOneTaskTypeDict } from '@/api/one/types/task';
import { useCostConfirmation } from '@/features/scan-config/components/cost-confirmation-modal';

vi.mock('@/api/one/estimate', () => ({ estimateTask: async () => ({ cost: 2 }) }));

const ITEMS = [
  { id: 'a', name: 'Coordinate A' },
  { id: 'b', name: 'Coordinate B' },
];
const CONTEXT = { virtualLabId: 'lab', projectId: 'project' };

function LaunchTab({ launch }: { launch: (ids: string[]) => void }) {
  const { openModal, modal } = useCostConfirmation({
    items: ITEMS,
    taskType: ObiOneTaskTypeDict.CircuitSimulation,
    workflowLabel: 'simulations',
    context: CONTEXT,
    onConfirm: launch,
  });

  return (
    <>
      <button type="button" onClick={openModal}>
        Launch
      </button>
      {modal}
    </>
  );
}

function renderLaunchTab() {
  const launch = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <LaunchTab launch={launch} />
    </QueryClientProvider>
  );
  return launch;
}

async function openCostWindow() {
  fireEvent.click(screen.getByRole('button', { name: 'Launch' }));
  await waitFor(() => expect(screen.getByTestId('scan-config-cost-confirm')).toBeEnabled());
}

const clickConfirm = () => fireEvent.click(screen.getByTestId('scan-config-cost-confirm'));
const clickCancel = () => fireEvent.click(screen.getByTestId('scan-config-cost-cancel'));

describe('useCostConfirmation', () => {
  it('launches once when Confirm is clicked twice before the window is gone', async () => {
    const launch = renderLaunchTab();
    await openCostWindow();

    clickConfirm();
    clickConfirm();

    expect(launch).toHaveBeenCalledTimes(1);
    expect(launch).toHaveBeenCalledWith(['a', 'b']);
  });

  it('launches nothing when Confirm is clicked after Cancel', async () => {
    const launch = renderLaunchTab();
    await openCostWindow();

    clickCancel();
    clickConfirm();

    expect(launch).not.toHaveBeenCalled();
  });

  it('launches again after the window is opened again', async () => {
    const launch = renderLaunchTab();
    await openCostWindow();
    clickConfirm();
    await waitFor(() => expect(screen.queryByTestId('scan-config-cost-confirm')).toBeNull());

    await openCostWindow();
    clickConfirm();

    expect(launch).toHaveBeenCalledTimes(2);
  });
});
