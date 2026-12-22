import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import Prompt from '@/features/ai-assistant/chat/prompt';

function renderPrompt(open: boolean) {
  return <Prompt value="" onChange={() => {}} onClick={() => {}} open={open} />;
}

it('focuses the prompt again each time the panel opens', () => {
  const { rerender } = render(renderPrompt(true));
  const input = screen.getByTestId('ai-chat-input');
  expect(document.activeElement).toBe(input);

  rerender(renderPrompt(false));
  input.blur();
  expect(document.activeElement).not.toBe(input);

  rerender(renderPrompt(true));
  expect(document.activeElement).toBe(input);
});
