import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { EditorTabs } from '@/features/logbook/log/editor-tabs';
import { TabKind } from '@/features/logbook/types';

import type { IEditorTab } from '@/features/logbook/types';

const tab = (id: string, pinned = false, onRename: IEditorTab['onRename'] = null): IEditorTab => ({
  tab: { kind: TabKind.Page, id },
  label: `Page ${id}`,
  hint: id,
  preview: false,
  icon: null,
  pinned,
  onRename,
});

const renderTabs = (tabs: readonly IEditorTab[], onSelect = vi.fn()) =>
  render(
    <EditorTabs
      tabs={tabs}
      active={tabs[0]?.tab ?? { kind: TabKind.Page, id: 'main' }}
      page={tabs[0]?.tab ?? { kind: TabKind.Page, id: 'main' }}
      status={null}
      onSelect={onSelect}
      onClose={vi.fn()}
    />
  );

const NAME = { name: 'Name of the log' };

const openField = () => {
  const onRename = vi.fn(async () => {});
  renderTabs([tab('main', true, onRename), tab('a')]);
  const [main] = screen.getAllByTestId('logbook-tab');
  return { onRename, main, field: screen.getByRole('textbox', NAME) };
};

test('the open log tab shows its name field; a tab without rename (a file) shows none', () => {
  openField();
  expect(screen.getAllByRole('textbox')).toHaveLength(1);
});

test('Enter saves the new name and puts focus back on the tab', () => {
  const { onRename, main, field } = openField();
  fireEvent.change(field, { target: { value: 'Results' } });
  fireEvent.keyDown(field, { key: 'Enter' });
  expect(document.activeElement).toBe(main);
  fireEvent.blur(field);
  expect(onRename).toHaveBeenCalledWith('Results');
});

test('Escape drops the typed name and puts focus back on the tab', async () => {
  const { onRename, main, field } = openField();
  fireEvent.change(field, { target: { value: 'Typo' } });
  fireEvent.keyDown(field, { key: 'Escape' });
  await waitFor(() => expect(document.activeElement).toBe(main));
  expect((field as HTMLInputElement).value).toBe('Page main');
  expect(onRename).not.toHaveBeenCalled();
});

test('leaving the field saves the new name', () => {
  const { onRename, field } = openField();
  fireEvent.change(field, { target: { value: 'Results' } });
  fireEvent.blur(field);
  expect(onRename).toHaveBeenCalledWith('Results');
});

test.each([
  ['an empty name', '   '],
  ['the same name', 'Page main'],
])('%s saves nothing', (_case, value) => {
  const { onRename, field } = openField();
  fireEvent.change(field, { target: { value } });
  fireEvent.blur(field);
  expect(onRename).not.toHaveBeenCalled();
});

test('arrow keys move between tabs, Home and End jump to the ends, Enter opens', () => {
  const onSelect = vi.fn();
  const tabs = [tab('main', true), tab('a'), tab('b')];
  renderTabs(tabs, onSelect);
  const [main, a, b] = screen.getAllByTestId('logbook-tab');
  main?.focus();
  fireEvent.keyDown(main as HTMLElement, { key: 'ArrowRight' });
  expect(document.activeElement).toBe(a);
  fireEvent.keyDown(a as HTMLElement, { key: 'End' });
  expect(document.activeElement).toBe(b);
  fireEvent.keyDown(b as HTMLElement, { key: 'ArrowRight' });
  expect(document.activeElement).toBe(main);
  fireEvent.keyDown(main as HTMLElement, { key: 'ArrowLeft' });
  expect(document.activeElement).toBe(b);
  fireEvent.keyDown(b as HTMLElement, { key: 'Home' });
  expect(document.activeElement).toBe(main);
  fireEvent.keyDown(main as HTMLElement, { key: 'ArrowRight' });
  fireEvent.keyDown(a as HTMLElement, { key: 'Enter' });
  expect(onSelect).toHaveBeenCalledWith({ kind: TabKind.Page, id: 'a' });
});
