import { atom } from 'jotai';

import type { AiAgentRateLimitEndpoint } from '@/services/ai-agent/hooks/rate-limit';

export const atomRateLimit = atom<AiAgentRateLimitEndpoint | null>(null);

/** Real, provider-reported input tokens for the last assistant turn vs. the
 * summarization budget, read off that message's `messageMetadata` (attached
 * server-side once the turn finishes — not an estimate). */
export const atomContextTokens = atom<{ used: number; budget: number } | null>(null);

/**
 * Shared prompt atom — the single source of truth for the chat input value.
 * External components (e.g. "Edit with chat" button) can write to this directly.
 */
export const promptAtom = atom<string>('');
