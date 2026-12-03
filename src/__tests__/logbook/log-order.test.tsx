import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createRef } from 'react';
import { expect, test, vi } from 'vitest';

import { DEFAULT_ORDER } from '@/features/logbook/api/research-logs';
import { OrderButton } from '@/features/logbook/board/log-order';
import { SettingsButton } from '@/features/logbook/board/rail';

// Radix keeps the anchor whose effect ran last. A custom anchor placed before the trigger
// loses to the trigger's own, a node replaced on the next render: the panel opens at 0,0.

test('the sort panel is placed against the search box, not a detached button', async () => {
  render(
    <label data-testid="search">
      <input aria-label="Search logs" />
      <OrderButton order={DEFAULT_ORDER} onOrder={vi.fn()} />
    </label>
  );
  const box = vi.spyOn(screen.getByTestId('search'), 'getBoundingClientRect');
  fireEvent.click(screen.getByRole('button', { name: /^Sort logs/ }));
  await waitFor(() => expect(box).toHaveBeenCalled());
});

test('the sort panel follows the search box while open: the positioner watches the real box', async () => {
  const watched: Element[] = [];
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(element: Element) {
        watched.push(element);
      }
      unobserve() {}
      disconnect() {}
    }
  );
  render(
    <label data-testid="search">
      <input aria-label="Search logs" />
      <OrderButton order={DEFAULT_ORDER} onOrder={vi.fn()} />
    </label>
  );
  fireEvent.click(screen.getByRole('button', { name: /^Sort logs/ }));
  await waitFor(() => expect(watched).toContain(screen.getByTestId('search')));
  vi.unstubAllGlobals();
});

test('the notification settings panel is placed against its given anchor', async () => {
  const card = createRef<HTMLDivElement>();
  render(
    <div ref={card} data-testid="card">
      <SettingsButton anchor={card} />
    </div>
  );
  const box = vi.spyOn(screen.getByTestId('card'), 'getBoundingClientRect');
  fireEvent.click(screen.getByRole('button', { name: 'Notification settings' }));
  await waitFor(() => expect(box).toHaveBeenCalled());
});
