import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'jotai';
import { expect, it } from 'vitest';

import { AiButton } from '@/ui/segments/ai/button';
import { usePanelState } from '@/ui/segments/ai/hooks';
import { PanelState } from '@/ui/segments/ai/types';

function PanelStateProbe() {
  const { state } = usePanelState();
  return <span data-testid="panel-state">{state}</span>;
}

it('opens and closes the assistant', () => {
  render(
    <Provider>
      <AiButton />
      <PanelStateProbe />
    </Provider>
  );
  const button = screen.getByTestId('ai-assistant-open-button');
  fireEvent.click(button);
  expect(screen.getByTestId('panel-state').textContent).toBe(PanelState.Expanded);
  fireEvent.click(button);
  expect(screen.getByTestId('panel-state').textContent).toBe(PanelState.Collapsed);
});
