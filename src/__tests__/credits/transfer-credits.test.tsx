import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { makeQueryClient } from '@/query-provider/query-client';
import { TransferCredits } from '@/ui/segments/virtual-lab-settings/elements/manage-credits';
import { keyBuilder } from '@/ui/use-query-keys/workspace';

const notify = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));

vi.mock('next/navigation', () => ({
  useParams: () => ({ virtualLabId: 'lab', projectId: 'project' }),
}));
vi.mock('@/components/notification', () => ({ useAppNotification: () => notify }));
vi.mock('@/hooks/session', () => ({ getClientSession: async () => ({ accessToken: 'token' }) }));
vi.mock('@/api/virtual-lab-svc/queries/virtual-lab', () => ({
  getVirtualLab: async () => ({ name: 'My lab' }),
}));
vi.mock('@/api/virtual-lab-svc/queries/project', () => ({
  listProjects: async () => ({ data: [{ id: 'project', name: 'My project' }] }),
}));

const WALLET_KEY = keyBuilder.wallet({ virtualLabId: 'lab', projectId: 'project' });

const balances = { lab: 100, project: 5 };
const sendTransfer = vi.fn<(url: string) => Promise<Response>>();

function moveCredits() {
  balances.lab -= 30;
  balances.project += 30;
}

function renderTransfer() {
  const client = makeQueryClient();
  const defaults = client.getDefaultOptions();
  client.setDefaultOptions({
    ...defaults,
    mutations: { ...defaults.mutations, retryDelay: 0 },
  });
  client.setQueryData(WALLET_KEY, { balance: 5 });
  render(
    <QueryClientProvider client={client}>
      <TransferCredits virtualLabId="lab" onBack={vi.fn()} />
    </QueryClientProvider>
  );
  return client;
}

async function transfer(amount: string) {
  await screen.findByText('100');
  await screen.findByText('My project');
  fireEvent.change(screen.getByPlaceholderText('0'), { target: { value: amount } });
  fireEvent.click(screen.getByRole('button', { name: /Transfer credits/ }));
}

describe('TransferCredits', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sendTransfer.mockReset();
    Object.assign(balances, { lab: 100, project: 5 });
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) =>
      init?.method === 'POST'
        ? sendTransfer(url)
        : Response.json({
            data: {
              balance: balances.lab,
              projects: [{ proj_id: 'project', balance: balances.project }],
            },
          })
    );
  });

  it.each([
    ['a 502', async () => Response.json({ message: 'Bad gateway' }, { status: 502 })],
    ['a lost reply', async () => Promise.reject(new TypeError('Failed to fetch'))],
  ])('sends the transfer once and reads the balances again after %s', async (_, reply) => {
    sendTransfer.mockImplementation(async () => {
      moveCredits();
      return reply();
    });
    const client = renderTransfer();
    await transfer('30');

    await waitFor(() => expect(notify.error).toHaveBeenCalledTimes(1));
    expect(sendTransfer).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('70')).toBeInTheDocument();
    expect(screen.getByText('35')).toBeInTheDocument();
    await waitFor(() => expect(client.getQueryState(WALLET_KEY)?.isInvalidated).toBe(true));
  });

  it('reads the balances again after a transfer that worked', async () => {
    sendTransfer.mockImplementation(async () => {
      moveCredits();
      return Response.json({});
    });
    const client = renderTransfer();
    await transfer('30');

    expect(await screen.findByText('70')).toBeInTheDocument();
    await waitFor(() => expect(notify.success).toHaveBeenCalledTimes(1));
    expect(sendTransfer).toHaveBeenCalledTimes(1);
    expect(screen.getByPlaceholderText('0')).toHaveValue('');
    await waitFor(() => expect(client.getQueryState(WALLET_KEY)?.isInvalidated).toBe(true));
  });
});
