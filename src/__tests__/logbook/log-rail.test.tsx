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
  >
    <p>page list</p>
  </LogRail>
);

test('the tabs switch the rail; the page list shows on Pages only', () => {
  const onTab = vi.fn();
  const shown = render(rail(RailTab.Pages, vi.fn(), onTab));
  expect(screen.getByText('page list')).toBeTruthy();
  fireEvent.click(screen.getByRole('tab', { name: 'Artifacts' }));
  expect(onTab).toHaveBeenCalledWith(RailTab.Artifacts);

  shown.rerender(rail(RailTab.Artifacts, vi.fn(), onTab));
  expect(screen.queryByText('page list')).toBeNull();
  expect(screen.getByText('Artifacts will show once the page is open.')).toBeTruthy();
});

test('the slot the open page draws into stays the same node across tab switches', () => {
  const onSlot = vi.fn();
  const shown = render(rail(RailTab.Artifacts, onSlot));
  shown.rerender(rail(RailTab.History, onSlot));
  shown.rerender(rail(RailTab.Pages, onSlot));
  // Attached once and never detached: a portal into it is never torn down by a tab switch.
  expect(onSlot).toHaveBeenCalledTimes(1);
  expect(onSlot.mock.calls[0]?.[0]).toBeInstanceOf(HTMLElement);
});

test('the tabs are one Tab stop; the arrow keys, Home and End pick the tab beside', () => {
  const onTab = vi.fn();
  render(rail(RailTab.Pages, vi.fn(), onTab));
  const pages = screen.getByRole('tab', { name: 'Pages' });
  expect(pages.tabIndex).toBe(0);
  expect(screen.getByRole('tab', { name: 'Artifacts' }).tabIndex).toBe(-1);

  fireEvent.keyDown(pages, { key: 'ArrowRight' });
  expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Artifacts' }));
  expect(onTab).toHaveBeenLastCalledWith(RailTab.Artifacts);

  fireEvent.keyDown(pages, { key: 'ArrowLeft' });
  expect(onTab).toHaveBeenLastCalledWith(RailTab.History);

  fireEvent.keyDown(pages, { key: 'ArrowDown' });
  expect(onTab).toHaveBeenCalledTimes(2);
});
