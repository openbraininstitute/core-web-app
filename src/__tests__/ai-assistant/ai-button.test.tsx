import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'jotai';
import { beforeEach, expect, it, vi } from 'vitest';

import { AiButton } from '@/ui/segments/ai/button';
import { usePanelState } from '@/ui/segments/ai/hooks';
import { PanelState } from '@/ui/segments/ai/types';

const chatStatus = vi.hoisted(() => ({ value: 'ready' }));

vi.mock('@/services/ai-agent/assistant', () => ({
  AiAssistant: { chat: { status: { get: () => chatStatus.value } } },
}));

function PanelStateProbe() {
  const { state } = usePanelState();
  return <span data-testid="panel-state">{state}</span>;
}

function renderOpen() {
  render(
    <Provider>
      <AiButton />
      <PanelStateProbe />
    </Provider>
  );
  fireEvent.click(screen.getByTestId('ai-assistant-open-button'));
  expect(screen.getByTestId('panel-state').textContent).toBe(PanelState.Expanded);
}

beforeEach(() => {
  chatStatus.value = 'ready';
});

it('closes the assistant at once while it is idle', () => {
  renderOpen();
  fireEvent.click(screen.getByTestId('ai-assistant-open-button'));
  expect(screen.getByTestId('panel-state').textContent).toBe(PanelState.Collapsed);
});

it('keeps the assistant open while a response is still coming in', () => {
  renderOpen();
  chatStatus.value = 'streaming';
  fireEvent.click(screen.getByTestId('ai-assistant-open-button'));
  expect(screen.getByTestId('panel-state').textContent).toBe(PanelState.Expanded);
});
