import { act, fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'jotai';
import { afterEach, expect, it } from 'vitest';

import { AiAssistant } from '@/services/ai-agent/assistant';
import { AiButton } from '@/ui/segments/ai/button';
import { usePanelState } from '@/ui/segments/ai/hooks';
import { PanelState } from '@/ui/segments/ai/types';

afterEach(() => {
  AiAssistant.chat.status.set('ready');
  AiAssistant.chat.messages.set([]);
});

function PanelStateProbe() {
  const { state } = usePanelState();
  return <span data-testid="panel-state">{state}</span>;
}

it('opens and closes the assistant', () => {
  render(
    <Provider>
      <AiButton />
      <PanelStateProbe />
    </Provider>
  );
  const button = screen.getByTestId('ai-assistant-open-button');
  fireEvent.click(button);
  expect(screen.getByTestId('panel-state').textContent).toBe(PanelState.Expanded);
  fireEvent.click(button);
  expect(screen.getByTestId('panel-state').textContent).toBe(PanelState.Collapsed);
});

it('flashes a dot while a reply comes in, and keeps one on the closed button until it is opened', () => {
  render(
    <Provider>
      <AiButton />
    </Provider>
  );
  const button = screen.getByTestId('ai-assistant-open-button');
  expect(screen.queryByTestId('ai-assistant-dot')).toBeNull();

  act(() => AiAssistant.chat.status.set('streaming'));
  const working = screen.getByTestId('ai-assistant-dot');
  expect(working.getAttribute('data-state')).toBe('working');
  expect(working.getAttribute('class')).toContain('animate-pulse');

  act(() => AiAssistant.chat.status.set('ready'));
  const unseen = screen.getByTestId('ai-assistant-dot');
  expect(unseen.getAttribute('data-state')).toBe('unseen');
  expect(unseen.getAttribute('class')).not.toContain('animate-pulse');

  fireEvent.click(button);
  expect(screen.queryByTestId('ai-assistant-dot')).toBeNull();

  act(() => AiAssistant.chat.status.set('streaming'));
  expect(screen.getByTestId('ai-assistant-dot').getAttribute('data-state')).toBe('working');
  act(() => AiAssistant.chat.status.set('ready'));
  expect(screen.queryByTestId('ai-assistant-dot')).toBeNull();
});
