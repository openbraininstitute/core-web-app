import { expect, it, vi } from 'vitest';

import { AiAssistant } from '@/services/ai-agent/assistant';

vi.mock('@/services/ai-agent/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/ai-agent/api')>()),
  serviceAiAgentThreadList: async () => ({ results: [] }),
  serviceAiAgentThreadCreate: () => new Promise(() => {}),
}));

it('drops the previous project thread as soon as the project changes', async () => {
  AiAssistant.isEmptyThread.set(true);
  AiAssistant.threadId.set('old-thread');
  AiAssistant.init({ accessToken: 'token', virtualLabId: 'lab', projectId: 'project-a' });
  await new Promise((resolve) => {
    setTimeout(resolve, 80);
  });
  AiAssistant.threadId.set('project-a-thread');

  AiAssistant.init({ accessToken: 'token', virtualLabId: 'lab', projectId: 'project-b' });
  await new Promise((resolve) => {
    setTimeout(resolve, 80);
  });

  expect(AiAssistant.threadId.get()).toBeUndefined();
});
