import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { SimpleGrid } from '@/features/data-grid/presets/simple-grid';

import type { IGridDataSource } from '@/features/data-grid/core';
import type { ISimpleColumn } from '@/features/data-grid/presets/simple-grid';

type TRow = { id: string; name: string; owner: string };

const ROWS: TRow[] = [
  { id: 'a', name: 'Alpha', owner: 'ann' },
  { id: 'b', name: 'Beta', owner: 'bob' },
];

const COLUMNS: Array<ISimpleColumn<TRow>> = [
  { id: 'name', header: 'Name', field: 'name' },
  {
    id: 'owner',
    header: 'Owner',
    renderCell: (row) => <a href={`/users/${row.owner}`}>{row.owner}</a>,
  },
];

const rowHref = (row: TRow) => `/rows/${row.id}`;

function linksTo(container: HTMLElement, href: string) {
  return Array.from(container.querySelectorAll<HTMLAnchorElement>(`a[href="${href}"]`));
}

async function expectRowLinks(container: HTMLElement) {
  await waitFor(() => expect(container.textContent).toContain('Alpha'));

  const links = linksTo(container, '/rows/a');
  expect(links).toHaveLength(2);
  const [first, second] = links;
  expect(first.getAttribute('tabindex')).toBeNull();
  expect(first.getAttribute('aria-labelledby')).toBeTruthy();
  expect(document.getElementById(first.getAttribute('aria-labelledby') ?? '')?.textContent).toBe(
    'Alpha'
  );
  expect(second.getAttribute('tabindex')).toBe('-1');
  expect(second.getAttribute('aria-hidden')).toBe('true');

  const owner = linksTo(container, '/users/ann')[0];
  expect(owner.closest('a[href="/rows/a"]')).toBeNull();
}

describe('SimpleGrid getRowHref', () => {
  it('links each row in the basic grid, keeping the links inside cells', async () => {
    const { container } = render(
      <SimpleGrid columns={COLUMNS} rows={ROWS} getRowId={(r) => r.id} getRowHref={rowHref} />
    );
    await expectRowLinks(container);
  });

  it('links each row in the server grid', async () => {
    const dataSource: IGridDataSource<TRow> = {
      fetch: () => Promise.resolve({ rows: ROWS, total: ROWS.length }),
    };
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { container } = render(
      <QueryClientProvider client={client}>
        <SimpleGrid
          columns={COLUMNS}
          serverSide={{ dataSource, queryKey: ['row-links'] }}
          getRowId={(r) => r.id}
          getRowHref={rowHref}
        />
      </QueryClientProvider>
    );
    await expectRowLinks(container);
  });

  it('adds no links without getRowHref', async () => {
    const { container } = render(
      <SimpleGrid columns={COLUMNS} rows={ROWS} getRowId={(r) => r.id} />
    );
    await waitFor(() => expect(container.textContent).toContain('Alpha'));
    expect(linksTo(container, '/rows/a')).toHaveLength(0);
  });
});
