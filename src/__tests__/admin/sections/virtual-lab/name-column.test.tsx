import { render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { nameColumn } from '@/admin/sections/virtual-lab/ui/columns';
import { AdminRowsGrid } from '@/admin/shared/grid';

import type { ISimpleColumn } from '@/features/data-grid/presets/simple-grid';

type TLab = { id: string; name: string; deleted: boolean; projects: number };

const LABS: TLab[] = [
  { id: 'a1b2c3d4-0000-4000-8000-000000000001', name: 'CA1 lab', deleted: false, projects: 4 },
  { id: 'e5f6a7b8-0000-4000-8000-000000000002', name: '', deleted: true, projects: 0 },
];

const COLUMNS: Array<ISimpleColumn<TLab>> = [
  nameColumn('vlab'),
  { id: 'projects', header: 'Projects', getValue: (lab) => lab.projects },
];

describe('admin list name column', () => {
  it('links the name to the detail page and leaves the other cells as text', async () => {
    render(
      <AdminRowsGrid<TLab> what="labs" columns={COLUMNS} rows={LABS} getRowId={(lab) => lab.id} />
    );

    const link = await screen.findByRole('link', { name: 'CA1 lab' });
    expect(link).toHaveAttribute('href', `/app/admin/virtual-labs/${LABS[0].id}`);

    const projects = screen.getByText('4');
    expect(projects.closest('a')).toBeNull();
    expect(projects.closest('.ag-selectable')).not.toBeNull();
  });

  it('falls back to the short id when a row has no name', async () => {
    render(
      <AdminRowsGrid<TLab> what="labs" columns={COLUMNS} rows={LABS} getRowId={(lab) => lab.id} />
    );

    await waitFor(() => expect(screen.getAllByRole('link')).toHaveLength(2));
    const unnamed = screen.getByRole('link', { name: 'e5f6a7b8…' });
    expect(unnamed).toHaveAttribute('href', `/app/admin/virtual-labs/${LABS[1].id}`);
    const row = unnamed.closest('[role="row"]');
    if (!(row instanceof HTMLElement)) throw new Error('expected the link inside a row');
    expect(within(row).getByText('Deleted')).toBeInTheDocument();
  });
});
