import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getVirtualLabAccountBalance } from '@/services/virtual-lab/labs';
import { BalanceCard } from '@/ui/segments/project/credits/balance-card';

vi.mock('@/services/virtual-lab/labs', () => ({ getVirtualLabAccountBalance: vi.fn() }));
vi.mock('@/features/credits', () => ({ PricingButton: () => null }));
vi.mock('@/hooks/use-user-membership', () => ({
  useWorkspaceMembership: () => ({ isVirtualLabAdmin: true }),
}));
vi.mock('@/ui/hooks/use-workspace', () => ({
  useWorkspace: () => ({ virtualLabId: 'lab', projectId: 'project' }),
}));

const balance = vi.mocked(getVirtualLabAccountBalance);

function renderCard() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <BalanceCard />
    </QueryClientProvider>
  );
}

describe('BalanceCard', () => {
  beforeEach(() => {
    balance.mockReset();
  });

  it('shows a dash, not 0, when the balance cannot be loaded', async () => {
    balance.mockRejectedValue(new Error('accounting is down'));
    renderCard();

    await waitFor(() =>
      expect(screen.getByTestId('virtual-lab-credits-balance').textContent).toBe(
        'Virtual lab credits—'
      )
    );
    expect(screen.getByTestId('project-credits-balance').textContent).toBe('Project credits—');
  });

  it('shows a real 0', async () => {
    balance.mockResolvedValue({
      data: { balance: 0, projects: [{ proj_id: 'project', balance: 0 }] },
    } as unknown as Awaited<ReturnType<typeof getVirtualLabAccountBalance>>);
    renderCard();

    await waitFor(() =>
      expect(screen.getByTestId('virtual-lab-credits-balance').textContent).toBe(
        'Virtual lab credits0'
      )
    );
    expect(screen.getByTestId('project-credits-balance').textContent).toBe('Project credits0');
  });
});
