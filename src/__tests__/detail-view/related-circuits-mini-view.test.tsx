import { act, render, screen } from '@testing-library/react';
import { Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import { selectRelatedCircuit } from '@/ui/segments/explore/circuit/elements/related-circuits/select-circuit';
import { WithMiniDetailView } from '@/ui/segments/explore/circuit/elements/related-circuits/with-mini-detail-view';

import type { ICircuit } from '@/api/entitycore/types/entities/circuit';

vi.mock('@/ui/hooks/use-workspace', () => ({
  useWorkspace: () => ({ virtualLabId: 'vlab', projectId: 'proj' }),
}));

vi.mock('@/ui/segments/mini-detail-view/mini-detail-view', () => ({
  MiniDetailView: () => <div data-testid="mini-detail-view" />,
}));

const circuit = { id: 'circuit-1', name: 'Related circuit' } as ICircuit;

function panel() {
  return screen.getByTestId('mini-detail-view').parentElement as HTMLElement;
}

describe('related circuits mini detail view', () => {
  it('opens the clicked circuit in the mini detail view, without navigating', () => {
    const events: CustomEvent[] = [];
    const listener = (event: Event) => events.push(event as CustomEvent);
    window.addEventListener('SelectEntityClickEvent', listener);

    selectRelatedCircuit('/base', circuit, 'circuit');

    window.removeEventListener('SelectEntityClickEvent', listener);
    expect(events.map((event) => event.detail)).toEqual([{ display: true, data: circuit }]);
  });

  it('shows the panel on a row click and closes it when the tab goes', () => {
    const closes: CustomEvent[] = [];
    const listener = (event: Event) => closes.push(event as CustomEvent);

    const { unmount } = render(
      <Provider>
        <WithMiniDetailView>
          <div>grid</div>
        </WithMiniDetailView>
      </Provider>
    );
    expect(panel().className).toContain('hidden');

    act(() => selectRelatedCircuit('/base', circuit, 'circuit'));
    expect(panel().className).not.toContain('hidden');

    window.addEventListener('SelectEntityClickEvent', listener);
    unmount();
    window.removeEventListener('SelectEntityClickEvent', listener);
    expect(closes.map((event) => event.detail)).toEqual([{ display: false, data: null }]);
  });
});
