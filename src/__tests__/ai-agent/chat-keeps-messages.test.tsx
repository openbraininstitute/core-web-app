import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { afterEach, expect, it, vi } from 'vitest';

import { AiAssistant } from '@/services/ai-agent/assistant';
import { useServiceAiAgentChat } from '@/services/ai-agent/hooks/chat';

import type { UIMessage } from '@ai-sdk/react';
import type { ReactNode } from 'react';

const THREAD = 'thread-1';
const chatState = vi.hoisted(() => ({ setMessages: (_: UIMessage[]) => {} }));

vi.mock('@ai-sdk/react', async () => {
  const { useState } = await import('react');
  return {
    useChat: ({ messages }: { messages?: unknown[] }) => {
      const [current, setMessages] = useState<UIMessage[]>((messages ?? []) as UIMessage[]);
      chatState.setMessages = setMessages;
      return {
        messages: current,
        setMessages,
        status: 'ready',
        error: undefined,
        sendMessage: vi.fn(),
        stop: vi.fn(),
        addToolApprovalResponse: vi.fn(),
      };
    },
  };
});
vi.mock('@/services/ai-agent/assistant', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/ai-agent/assistant')>()),
  useAiAssistant: () => ({}),
}));
vi.mock('@/hooks/useAccessToken', () => ({ useAccessToken: () => 'token' }));
vi.mock('@/util/params', () => ({
  useParamVirtualLabId: () => 'lab',
  useParamProjectId: () => 'project',
}));

const message = (id: string, role: 'user' | 'assistant'): UIMessage => ({
  id,
  role,
  parts: [{ type: 'text', text: id }],
});

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={new QueryClient()}>
      <Provider store={createStore()}>{children}</Provider>
    </QueryClientProvider>
  );
}

afterEach(() => {
  AiAssistant.threadId.set(undefined);
});

it('shows the conversation again when the assistant is closed and reopened', () => {
  AiAssistant.threadId.set(THREAD);
  const first = renderHook(() => useServiceAiAgentChat(THREAD), { wrapper });
  const conversation = [message('question', 'user'), message('answer', 'assistant')];
  act(() => chatState.setMessages(conversation));

  first.unmount();
  const reopened = renderHook(() => useServiceAiAgentChat(THREAD), { wrapper });

  expect(reopened.result.current.messages).toEqual(conversation);
});

it('does not carry the conversation into another thread', () => {
  AiAssistant.threadId.set(THREAD);
  const first = renderHook(() => useServiceAiAgentChat(THREAD), { wrapper });
  act(() => chatState.setMessages([message('question', 'user')]));

  act(() => AiAssistant.threadId.set(undefined));
  first.unmount();

  expect(AiAssistant.initialMessages.get()).toEqual([]);
});
