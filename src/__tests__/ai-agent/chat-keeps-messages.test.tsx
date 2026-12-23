import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { AiAssistant } from '@/services/ai-agent/assistant';
import { configStateAtom, useServiceAiAgentChat } from '@/services/ai-agent/hooks/chat';

import type { UIMessage } from '@ai-sdk/react';
import type { ChatStatus } from 'ai';
import type { ReactNode } from 'react';

const THREAD = 'thread-1';
const KEY = 'circuit_simulation_config';

const chatState = vi.hoisted(() => ({
  setMessages: (_: UIMessage[]) => {},
  status: 'ready' as ChatStatus,
}));
const server = vi.hoisted(() => ({ messages: [] as unknown[] }));

vi.mock('@ai-sdk/react', async () => {
  const { useState } = await import('react');
  return {
    useChat: ({ messages }: { messages?: UIMessage[] }) => {
      const [current, setMessages] = useState<UIMessage[]>(messages ?? []);
      chatState.setMessages = setMessages;
      return {
        messages: current,
        setMessages,
        status: chatState.status,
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
vi.mock('@/services/ai-agent/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/ai-agent/api')>()),
  serviceAiAgentThreadMessages: async () => ({ results: [...server.messages].reverse() }),
}));
vi.mock('@/hooks/useAccessToken', () => ({ useAccessToken: () => 'token' }));
vi.mock('@/util/params', () => ({
  useParamVirtualLabId: () => 'lab',
  useParamProjectId: () => 'project',
}));

const text = (id: string, role: 'user' | 'assistant'): UIMessage => ({
  id,
  role,
  parts: [{ type: 'text', text: id }],
});

const editstate = (toolCallId: string, campaign: string) =>
  ({
    type: 'tool-editstate',
    toolCallId,
    state: 'output-available',
    input: {},
    output: { state: { [KEY]: { info: { campaign_name: campaign } } } },
  }) as UIMessage['parts'][number];

const pythonAwaitingApproval = {
  type: 'tool-run_python',
  toolCallId: 'python-1',
  state: 'approval-requested',
  input: {},
  approval: { id: 'approval-1' },
} as unknown as UIMessage['parts'][number];

let store = createStore();
let queryClient = new QueryClient();

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <Provider store={store}>{children}</Provider>
    </QueryClientProvider>
  );
}

const open = () => renderHook(() => useServiceAiAgentChat(THREAD), { wrapper });

beforeEach(() => {
  store = createStore();
  queryClient = new QueryClient();
  AiAssistant.setQueryClient(queryClient);
  chatState.status = 'ready';
  server.messages = [];
  AiAssistant.isEmptyThread.set(true);
  AiAssistant.threadId.set(THREAD);
  AiAssistant.isEmptyThread.set(false);
});

afterEach(() => {
  AiAssistant.threadId.set(undefined);
});

it('shows the conversation again when the assistant is closed and reopened', () => {
  const first = open();
  const conversation = [text('question', 'user'), text('answer', 'assistant')];
  act(() => chatState.setMessages(conversation));

  first.unmount();
  const reopened = open();

  expect(reopened.result.current.messages).toEqual(conversation);
});

it('does not carry the conversation into another thread', () => {
  const first = open();
  act(() => chatState.setMessages([text('question', 'user')]));

  act(() => AiAssistant.threadId.set(undefined));
  first.unmount();

  expect(AiAssistant.initialMessages.get()).toEqual([]);
});

it('applies an edit that arrives after a tool approval in a reopened chat', () => {
  const first = open();
  const asking: UIMessage = {
    id: 'reply',
    role: 'assistant',
    parts: [pythonAwaitingApproval],
  };
  act(() => chatState.setMessages([text('question', 'user'), asking]));
  first.unmount();

  open();
  act(() =>
    chatState.setMessages([
      text('question', 'user'),
      { ...asking, parts: [pythonAwaitingApproval, editstate('edit-1', 'after approval')] },
    ])
  );

  expect(store.get(configStateAtom)).toEqual({ info: { campaign_name: 'after approval' } });
});

it('does not apply an edit again when it comes back with the conversation', () => {
  const first = open();
  const edited: UIMessage = {
    id: 'reply',
    role: 'assistant',
    parts: [editstate('edit-1', 'already applied')],
  };
  act(() => chatState.setMessages([text('question', 'user'), edited]));
  first.unmount();
  store.set(configStateAtom, {});

  open();

  expect(store.get(configStateAtom)).toEqual({});
});

it('reloads the thread from the server when the chat closed mid-reply', async () => {
  const first = open();
  act(() => chatState.setMessages([text('question', 'user'), text('half an ans', 'assistant')]));
  chatState.status = 'streaming';
  first.rerender();
  first.unmount();
  chatState.status = 'ready';

  const saved = [text('question', 'user'), text('the whole answer', 'assistant')];
  server.messages = saved;
  open();

  await waitFor(() => expect(AiAssistant.initialMessages.get()).toEqual(saved));
});

it('stops saying a reply is coming in once the chat is gone', () => {
  chatState.status = 'streaming';
  const first = open();
  expect(AiAssistant.chat.status.get()).toBe('streaming');

  first.unmount();

  expect(AiAssistant.chat.status.get()).toBe('ready');
});
