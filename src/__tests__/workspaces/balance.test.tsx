import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { Wallet } from '@/ui/segments/project/balance';

const getBalance = vi.hoisted(() => vi.fn());

vi.mock('next/navigation', () => ({
  useParams: () => ({ virtualLabId: 'lab', projectId: 'project' }),
}));
vi.mock('@/services/virtual-lab/projects', () => ({ getProjectAccountBalance: getBalance }));

function renderWallet() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Wallet />
    </QueryClientProvider>
  );
}

it('shows the balance', async () => {
  getBalance.mockResolvedValue({ balance: '42.5' });
  renderWallet();
  expect(await screen.findByText('42.5')).toBeInTheDocument();
  expect(screen.queryByRole('img', { name: 'warning' })).toBeNull();
});

it('shows a warning in place of the coins when the balance fails to load', async () => {
  getBalance.mockRejectedValue(new Error('No balance'));
  renderWallet();
  expect(await screen.findByRole('img', { name: 'warning' })).toBeInTheDocument();
});
