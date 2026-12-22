import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';

import { useServiceAiAgentSuggestionFromUserJourney } from '@/services/ai-agent/hooks/suggestion';

const page = vi.hoisted(() => ({ frontendUrl: '/page-a' }));
const fetchSuggestions = vi.hoisted(() => vi.fn());

vi.mock('@/features/ai-assistant/chat/suggested-questions/snapshot', () => ({
  useSnapshot: () => ({ frontendUrl: page.frontendUrl }),
}));
vi.mock('@/hooks/useAccessToken', () => ({ useAccessToken: () => 'token' }));
vi.mock('@/util/params', () => ({
  useParamVirtualLabId: () => 'lab',
  useParamProjectId: () => 'project',
}));
vi.mock('@/services/ai-agent/api/suggestion', () => ({
  serviceAiAgentSuggestionFromUserJourney: fetchSuggestions,
}));

type TProps = { open: boolean; status: 'ready' | 'streaming' };

const mount = () =>
  renderHook(
    ({ open, status }: TProps) =>
      useServiceAiAgentSuggestionFromUserJourney('thread', status, true, open),
    { initialProps: { open: true, status: 'ready' } as TProps }
  );

beforeEach(() => {
  page.frontendUrl = '/page-a';
  fetchSuggestions.mockReset();
  fetchSuggestions.mockResolvedValue(['q']);
});

it('does not ask for new suggestions when the panel reopens with nothing changed', async () => {
  const hook = mount();
  await waitFor(() => expect(fetchSuggestions).toHaveBeenCalledTimes(1));

  hook.rerender({ open: false, status: 'ready' });
  hook.rerender({ open: true, status: 'ready' });
  hook.rerender({ open: false, status: 'ready' });
  hook.rerender({ open: true, status: 'ready' });

  expect(fetchSuggestions).toHaveBeenCalledTimes(1);
});

it('asks again on reopen when a reply finished while the panel was closed', async () => {
  const hook = mount();
  await waitFor(() => expect(fetchSuggestions).toHaveBeenCalledTimes(1));

  hook.rerender({ open: false, status: 'ready' });
  hook.rerender({ open: false, status: 'streaming' });
  hook.rerender({ open: false, status: 'ready' });
  hook.rerender({ open: true, status: 'ready' });

  await waitFor(() => expect(fetchSuggestions).toHaveBeenCalledTimes(2));
});
