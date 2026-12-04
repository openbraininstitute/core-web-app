import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { PageKind } from '@/api/logbook/types';
import { PageOutline } from '@/features/logbook/board/page-outline';
import { PageEdits } from '@/features/logbook/collaboration/page-edits';

import type { IPage } from '@/api/logbook/types';

const LOG = '00000000-0000-4000-8000-000000000001';

const page = (id: string, kind: IPage['kind'] = PageKind.Section): IPage => ({
  id,
  researchId: LOG,
  kind,
  title: id,
  position: 0,
  version: 1,
  editedAt: '2026-11-20T12:00:00Z',
  editedBy: null,
});
const pages = [page('Main', PageKind.Main), page('a'), page('b')];

vi.mock('@/features/logbook/api/pages', async (original) => ({
  ...(await original<typeof import('@/features/logbook/api/pages')>()),
  usePages: () => ({ data: pages }),
  useCreateSection: () => ({ mutateAsync: vi.fn() }),
  useRenamePage: () => ({ mutateAsync: vi.fn() }),
  useDeleteSection: () => ({ mutateAsync: vi.fn() }),
}));

const outline = (onOpen = vi.fn()) =>
  render(
    <PageOutline
      project={{ virtualLabId: 'lab', projectId: 'project' }}
      logId={LOG}
      logName="Log"
      pageId="a"
      edits={new PageEdits()}
      onOpen={onOpen}
    />
  );

const row = (name: string): HTMLElement =>
  screen.getByRole('button', { name: new RegExp(`^${name}`) });

test('the page list is one Tab stop: the open page and its actions', () => {
  outline();
  expect(row('Main').tabIndex).toBe(-1);
  expect(row('a').tabIndex).toBe(0);
  expect(row('b').tabIndex).toBe(-1);
  expect(screen.getByRole('button', { name: 'Actions for a' }).tabIndex).toBe(0);
  expect(screen.getByRole('button', { name: 'Actions for b' }).tabIndex).toBe(-1);
});

test('Up, Down, Home and End move to the page beside and open it, replacing the address', () => {
  const onOpen = vi.fn();
  outline(onOpen);
  fireEvent.keyDown(row('a'), { key: 'ArrowDown' });
  expect(document.activeElement).toBe(row('b'));
  expect(onOpen).toHaveBeenLastCalledWith(pages[2], { replace: true });

  fireEvent.keyDown(row('b'), { key: 'ArrowDown' });
  expect(onOpen).toHaveBeenLastCalledWith(pages[0], { replace: true });

  fireEvent.keyDown(row('Main'), { key: 'End' });
  expect(onOpen).toHaveBeenLastCalledWith(pages[2], { replace: true });

  fireEvent.keyDown(row('b'), { key: 'Home' });
  expect(document.activeElement).toBe(row('Main'));
  expect(onOpen).toHaveBeenCalledTimes(4);

  fireEvent.keyDown(row('Main'), { key: 'ArrowRight' });
  expect(onOpen).toHaveBeenCalledTimes(4);
});
