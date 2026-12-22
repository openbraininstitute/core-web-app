import { QueryClient } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { useEffect } from 'react';
import { expect, it, vi } from 'vitest';

import { MessageManager } from '@/services/ai-agent/assistant/manager/message';
import { Signal } from '@/services/ai-agent/assistant/signal';

import type { UIMessage } from '@ai-sdk/react';

let resolveMessages: (value: { results: UIMessage[] }) => void = () => {};

vi.mock('@/services/ai-agent/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/ai-agent/api')>()),
  serviceAiAgentThreadMessages: () =>
    new Promise((resolve) => {
      resolveMessages = resolve;
    }),
}));

it('shows a value that changed between the first render and the subscription', () => {
  const threadId = new Signal<string | undefined>('old-thread');

  function ClearsOnMount() {
    useEffect(() => threadId.set(undefined), []);
    return null;
  }

  function Panel() {
    const value = threadId.useValue();
    return (
      <>
        <span data-testid="thread">{value ?? 'none'}</span>
        <ClearsOnMount />
      </>
    );
  }

  render(<Panel />);
  expect(screen.getByTestId('thread').textContent).toBe('none');
});

it('drops a thread load that returns after another thread became current', async () => {
  const target = {
    initialMessages: new Signal<UIMessage[]>([]),
    threadId: new Signal<string | undefined>('thread-a'),
  };
  const manager = new MessageManager(target, new QueryClient());
  const load = manager.loadMessages(
    { accessToken: 'token', virtualLabId: 'lab', projectId: 'project' },
    'thread-a'
  );

  target.threadId.set('thread-b');
  resolveMessages({
    results: [{ id: 'a1', role: 'user', parts: [{ type: 'text', text: 'from A' }] }],
  });
  await load;

  expect(target.initialMessages.get()).toEqual([]);
});
