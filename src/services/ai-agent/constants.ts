import type { ChatStatus, ToolUIPart } from 'ai';

export const AgentChatStatus = {
  Submitted: 'submitted',
  Streaming: 'streaming',
  Ready: 'ready',
  Error: 'error',
} as const satisfies Record<string, ChatStatus>;
export type TAgentChatStatus = (typeof AgentChatStatus)[keyof typeof AgentChatStatus];

export const ToolCallState = {
  InputStreaming: 'input-streaming',
  InputAvailable: 'input-available',
  ApprovalRequested: 'approval-requested',
  ApprovalResponded: 'approval-responded',
  OutputAvailable: 'output-available',
  OutputError: 'output-error',
  OutputDenied: 'output-denied',
} as const satisfies Record<string, ToolUIPart['state']>;
