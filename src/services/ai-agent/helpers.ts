import { isToolUIPart } from 'ai';

import { ToolCallState } from '@/services/ai-agent/constants';

import type { ChatStatus, UIMessage } from 'ai';

const BUSY_CHAT_STATUSES: ReadonlySet<ChatStatus> = new Set(['submitted', 'streaming']);

/** No reply in flight: a failed reply (`error`) is idle too, so it never leaves the config locked. */
export function isChatIdle(status: ChatStatus): boolean {
  return !BUSY_CHAT_STATUSES.has(status);
}

/** Whether the tool call `toolCallId` already has its result in `messages`. */
export function hasToolOutput(messages: UIMessage[], toolCallId: string): boolean {
  return messages.some((message) =>
    message.parts.some(
      (part) =>
        isToolUIPart(part) &&
        part.toolCallId === toolCallId &&
        part.state === ToolCallState.OutputAvailable
    )
  );
}
