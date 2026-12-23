import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import AiAssistant from '@/features/ai-assistant/ai-assistant';

vi.mock('@/features/ai-assistant/chat', () => ({ default: () => null }));
vi.mock('@/features/ai-assistant/history', () => ({ default: () => null }));
vi.mock('@/features/ai-assistant/settings', () => ({ default: () => null }));
vi.mock('@/features/ai-assistant/panel-splitter', () => ({ default: () => null }));
vi.mock('@/services/ai-agent/assistant', () => ({
  useAiAssistant: () => ({
    threadId: { useValue: () => undefined },
    isEmptyThread: { useValue: () => true },
    chat: { status: { useValue: () => 'streaming' } },
  }),
}));

it('closes at once from its close button, even while a reply is coming in', () => {
  const onClose = vi.fn();
  render(<AiAssistant section="explore" fullscreen={false} onClose={onClose} />);
  fireEvent.click(screen.getByTestId('ai-assistant-close-button'));
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('alertdialog')).toBeNull();
});
