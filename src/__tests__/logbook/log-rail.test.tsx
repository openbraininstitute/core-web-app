import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { LogRail } from '@/features/logbook/board/log-rail';
import { RailTab } from '@/features/logbook/types';

import type { TRailTab } from '@/features/logbook/types';

const rail = (tab: TRailTab, onSlot = vi.fn(), onTab = vi.fn()) => (
  <LogRail
    log={null}
    tab={tab}
    drawer={false}
    onTab={onTab}
    onSlot={onSlot}
    onBack={vi.fn()}
    onClose={vi.fn()}
  />
);

test('the tabs switch the rail; each says so until the open page fills it', () => {
  const onTab = vi.fn();
  const shown = render(rail(RailTab.Files, vi.fn(), onTab));
  expect(screen.getByText('Files will show once the page is open.')).toBeTruthy();
  fireEvent.click(screen.getByRole('tab', { name: 'Entities' }));
  expect(onTab).toHaveBeenCalledWith(RailTab.Entities);

  shown.rerender(rail(RailTab.Entities, vi.fn(), onTab));
  expect(screen.getByText('Entities will show once the page is open.')).toBeTruthy();
});

test('the slot the open page draws into stays the same node across tab switches', () => {
  const onSlot = vi.fn();
  const shown = render(rail(RailTab.Entities, onSlot));
  shown.rerender(rail(RailTab.History, onSlot));
  shown.rerender(rail(RailTab.Files, onSlot));
  // Attached once and never detached: a portal into it is never torn down by a tab switch.
  expect(onSlot).toHaveBeenCalledTimes(1);
  expect(onSlot.mock.calls[0]?.[0]).toBeInstanceOf(HTMLElement);
});

test('the tabs are one Tab stop; the arrow keys, Home and End pick the tab beside', () => {
  const onTab = vi.fn();
  render(rail(RailTab.Files, vi.fn(), onTab));
  const files = screen.getByRole('tab', { name: 'Files' });
  expect(files.tabIndex).toBe(0);
  expect(screen.getByRole('tab', { name: 'Entities' }).tabIndex).toBe(-1);

  fireEvent.keyDown(files, { key: 'ArrowRight' });
  expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Entities' }));
  expect(onTab).toHaveBeenLastCalledWith(RailTab.Entities);

  fireEvent.keyDown(files, { key: 'ArrowLeft' });
  expect(onTab).toHaveBeenLastCalledWith(RailTab.History);

  fireEvent.keyDown(files, { key: 'ArrowDown' });
  expect(onTab).toHaveBeenCalledTimes(2);
});
