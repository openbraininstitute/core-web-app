import { act } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

import { createTable } from './table-fixture';

import type { IGridSchema } from '@/features/data-grid/core';
import type { ITableOptions, ITestRow } from './table-fixture';

const FITTED: Partial<IGridSchema<ITestRow>> = {
  columns: [
    { id: 'name', header: 'Name', getValue: (row) => row.name, width: { flex: 1 } },
    {
      id: 'species',
      header: 'Species',
      getValue: (row) => row.species,
      width: { fitContent: true },
    },
  ],
};

function markupOf(box: HTMLElement) {
  const copy = box.cloneNode(true) as HTMLElement;
  for (const hidden of copy.querySelectorAll('input[aria-hidden]')) hidden.remove();
  return copy.innerHTML;
}

async function hydrate(props: ITableOptions) {
  const box = document.createElement('div');
  document.body.append(box);
  const server = createTable(props);
  box.innerHTML = renderToString(<server.Table />);
  const before = markupOf(box);
  const problems: unknown[] = [];
  const log = vi.spyOn(console, 'error').mockImplementation((...args) => problems.push(args));

  const browser = createTable(props);
  const root = await act(async () =>
    hydrateRoot(box, <browser.Table />, { onRecoverableError: (e) => problems.push(e) })
  );
  const after = markupOf(box);

  await act(async () => root.unmount());
  log.mockRestore();
  box.remove();
  return { before, after, problems };
}

describe('the list table when the browser takes over the page', () => {
  it.each([
    ['rows with checkboxes', { selectionEnabled: true }],
    ['fitted columns', { schema: FITTED }],
    ['fitted columns without rows', { schema: FITTED, rows: [], section: 'never opened' }],
    ['a loading list', { rows: [], loading: true }],
    [
      'rows that open',
      { detail: { provider: { canExpand: () => true }, render: () => <p>detail</p> } },
    ],
  ])('keeps the markup of %s', async (_, props) => {
    const { before, after, problems } = await hydrate(props);

    expect(problems).toEqual([]);
    expect(after).toBe(before);
  });
});
