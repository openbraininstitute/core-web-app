import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from 'antd';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { StandalonePaymentForm } from '@/features/payments/standalone/standalone-payment-form';
import { messages } from '@/i18n/en/payment';
import { keyBuilder as userKeyBuilder } from '@/ui/use-query-keys/user';
import { keyBuilder } from '@/ui/use-query-keys/workspace';

import type { ReactNode } from 'react';

const mocks = vi.hoisted(() => ({
  createStandalonePayment: vi.fn(),
  stripe: { confirmSetup: vi.fn() },
  elements: {},
  session: { data: { user: { name: 'Ada', email: 'ada@example.com' } } },
}));

vi.mock('next-auth/react', () => ({ useSession: () => mocks.session }));
vi.mock('@stripe/react-stripe-js', () => ({
  useStripe: () => mocks.stripe,
  useElements: () => mocks.elements,
  Elements: ({ children }: { children: ReactNode }) => children,
  AddressElement: ({ onChange }: { onChange: (event: unknown) => void }) => (
    <button
      type="button"
      onClick={() => onChange({ value: { name: 'Ada', address: { country: 'CH' } } })}
    >
      Fill address
    </button>
  ),
  PaymentElement: ({ onReady }: { onReady: () => void }) => (
    <button type="button" onClick={onReady}>
      Fill card
    </button>
  ),
}));
vi.mock('@/api/virtual-lab-svc/queries/payment', () => ({
  createStandalonePayment: mocks.createStandalonePayment,
}));
vi.mock('@/api/virtual-lab-svc/queries/billing', () => ({
  convertCreditsToCurrency: async () => ({ credits: 100, currency: 'chf', amount: 500, rate: '5' }),
  createBillingQuote: async () => ({
    quote_id: 'quote-1',
    subtotal: 500,
    tax_amount: 0,
    total: 500,
    currency: 'chf',
  }),
}));
vi.mock('@/api/virtual-lab-svc/queries/config', () => ({
  getCountries: async () => [{ code: 'CH' }],
}));
vi.mock('@/api/virtual-lab-svc/queries/user', () => ({ getUserProfile: async () => null }));

const virtualLabId = 'vlab-1';
const balanceKey = keyBuilder.accounting({ virtualLabId });
const profileKey = userKeyBuilder.profile();

function setup() {
  const queryClient = new QueryClient();
  queryClient.setQueryData(balanceKey, { balance: 0 });
  const onCancel = vi.fn();
  const reply = Promise.withResolvers<unknown>();
  mocks.createStandalonePayment.mockReturnValue(reply.promise);

  const page = (form: string | null) => (
    <QueryClientProvider client={queryClient}>
      <App>
        {form && (
          <StandalonePaymentForm
            key={form}
            virtualLabId={virtualLabId}
            onCancel={onCancel}
            onSetupIntentRefreshNeeded={async () => {}}
          />
        )}
      </App>
    </QueryClientProvider>
  );
  const { rerender } = render(page('first'));

  return {
    onCancel,
    close: () => rerender(page(null)),
    openAgain: () => rerender(page('second')),
    succeed: () => act(async () => reply.resolve({ data: { amount_total: 500, currency: 'chf' } })),
    fail: () => act(async () => reply.reject(new Error('declined'))),
    isStale: (queryKey: string[]) => queryClient.getQueryState(queryKey)?.isInvalidated,
  };
}

async function pay() {
  fireEvent.click(await screen.findByText('Fill address'));
  fireEvent.click(screen.getByText('Fill card'));
  fireEvent.change(screen.getByPlaceholderText('0'), { target: { value: '100' } });
  fireEvent.click(screen.getByRole('checkbox'));
  const button = screen.getByRole('button', { name: /pay/i });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  await waitFor(() => expect(mocks.createStandalonePayment).toHaveBeenCalledTimes(1));
}

describe('StandalonePaymentForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.stripe.confirmSetup.mockResolvedValue({
      setupIntent: { status: 'succeeded', payment_method: 'pm-1' },
    });
  });

  it('shows the result and refreshes the balance and profile when closed during the payment', async () => {
    const form = setup();
    await pay();
    form.close();

    await form.succeed();

    expect(
      await screen.findByText(/Successfully purchased 100 credits for CHF/)
    ).toBeInTheDocument();
    expect(form.isStale(profileKey)).toBe(true);
    await waitFor(() => expect(form.isStale(balanceKey)).toBe(true), { timeout: 3_000 });
  });

  it('leaves a window opened again during the payment as it is', async () => {
    const form = setup();
    await pay();
    form.close();
    form.openAgain();

    await form.succeed();

    expect(await screen.findByText(/Successfully purchased 100 credits/)).toBeInTheDocument();
    expect(form.onCancel).not.toHaveBeenCalled();
  });

  it('shows the failure when closed during the payment', async () => {
    const form = setup();
    await pay();
    form.close();

    await form.fail();

    expect(await screen.findByText(messages.paymentProcessingErrorTitle)).toBeInTheDocument();
    expect(screen.queryByText(/Successfully purchased/)).not.toBeInTheDocument();
    expect(form.isStale(profileKey)).toBe(true);
    expect(form.isStale(balanceKey)).toBe(false);
  });

  it('closes the window once after a payment', async () => {
    const form = setup();
    await pay();

    await form.succeed();

    expect(await screen.findByText(/Successfully purchased 100 credits/)).toBeInTheDocument();
    expect(form.onCancel).toHaveBeenCalledTimes(1);
  });
});
