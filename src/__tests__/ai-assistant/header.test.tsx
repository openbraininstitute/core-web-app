import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';

import AiAssistant from '@/features/ai-assistant/ai-assistant';

const chatStatus = vi.hoisted(() => ({ value: 'ready' }));

vi.mock('@/features/ai-assistant/chat', () => ({ default: () => null }));
vi.mock('@/features/ai-assistant/history', () => ({ default: () => null }));
vi.mock('@/features/ai-assistant/settings', () => ({ default: () => null }));
vi.mock('@/features/ai-assistant/panel-splitter', () => ({ default: () => null }));
vi.mock('@/services/ai-agent/assistant', () => ({
  AiAssistant: { chat: { status: { get: () => chatStatus.value } } },
  useAiAssistant: () => ({
    threadId: { useValue: () => undefined },
    isEmptyThread: { useValue: () => true },
    chat: { status: { useValue: () => chatStatus.value } },
  }),
}));

beforeEach(() => {
  chatStatus.value = 'ready';
});

it('closes at once from its close button while the assistant is idle', () => {
  const onClose = vi.fn();
  render(<AiAssistant section="explore" fullscreen={false} onClose={onClose} />);
  fireEvent.click(screen.getByTestId('ai-assistant-close-button'));
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

it('asks before closing while a response is still coming in', () => {
  chatStatus.value = 'streaming';
  const onClose = vi.fn();
  render(<AiAssistant section="explore" fullscreen={false} onClose={onClose} />);
  fireEvent.click(screen.getByTestId('ai-assistant-close-button'));
  expect(onClose).not.toHaveBeenCalled();
  expect(screen.getByRole('alertdialog')).toBeTruthy();
  fireEvent.click(screen.getByTestId('ai-assistant-close-confirm'));
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('alertdialog')).toBeNull();
});
