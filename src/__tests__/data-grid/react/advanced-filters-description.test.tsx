import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  createDefaultOperatorRegistry,
  FilterOptionsKind,
  GridController,
  OperatorId,
} from '@/features/data-grid/core';
import { AdvancedFiltersMenu } from '@/features/data-grid/react/advanced-filters';

import type { IGridSchema, TFilterDescription } from '@/features/data-grid/core';

interface IRow {
  id: string;
}

function renderMenu(description: TFilterDescription) {
  const schema: IGridSchema<IRow> = {
    id: 't',
    getRowId: (r) => r.id,
    columns: [
      { id: 'name', header: 'Name', filter: { operators: [OperatorId.Ilike], field: 'name' } },
      {
        id: 'project',
        header: 'Project',
        auxiliary: true,
        filter: {
          operators: [OperatorId.In],
          description,
          options: {
            kind: FilterOptionsKind.Static,
            items: [
              { id: 'current', label: 'This project' },
              { id: 'other', label: 'Other project' },
            ],
          },
        },
      },
    ],
  };
  const controller = new GridController<IRow>({
    schema,
    context: { dataType: 't' },
    defaultPageSize: 30,
  });
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <AdvancedFiltersMenu
        controller={controller}
        state={controller.store.getSnapshot()}
        operators={createDefaultOperatorRegistry()}
        onClose={() => {}}
      />
    </QueryClientProvider>
  );
}

describe('AdvancedFiltersMenu: a hidden column filter with a description', () => {
  it('shows a sentence as it is', () => {
    const { getByRole } = renderMenu('Which project a row belongs to.');
    expect(getByRole('menuitem', { name: /Project/ }).textContent).toContain(
      'Which project a row belongs to.'
    );
  });

  it('shows a list of terms as one line of their names', () => {
    const { getByRole } = renderMenu([
      { term: 'This project', text: 'Rows of the current project.' },
      { term: 'Other project', text: 'Public rows of other projects.' },
    ]);
    expect(getByRole('menuitem', { name: /Project/ }).textContent).toContain(
      'This project, Other project'
    );
  });
});
