import { atom } from 'jotai';

import type { AiAgentRateLimitEndpoint } from '@/services/ai-agent/hooks/rate-limit';

export const atomRateLimit = atom<AiAgentRateLimitEndpoint | null>(null);

/** Estimated tokens used by the thread vs. the budget before older messages
 * get summarized, read off the chat-stream response headers. */
export const atomContextTokens = atom<{ used: number; budget: number } | null>(null);

/**
 * Shared prompt atom — the single source of truth for the chat input value.
 * External components (e.g. "Edit with chat" button) can write to this directly.
 */
export const promptAtom = atom<string>('');
