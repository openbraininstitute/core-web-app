import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  createDefaultOperatorRegistry,
  FilterOptionsKind,
  FilterValueKind,
  GridActionType,
  GridController,
  OperatorId,
} from '@/features/data-grid/core';
import { FilterEditor } from '@/features/data-grid/react';

import type { IFilterTarget, IGridSchema } from '@/features/data-grid/core';
import type { IFilterEditorContext } from '@/features/data-grid/react/filters/context';

interface Row {
  id: string;
}

const SCHEMA: IGridSchema<Row> = {
  id: 'test',
  getRowId: (r) => r.id,
  columns: [{ id: 'type', header: 'Type' }],
};

const facets = {
  workflow_type: [
    { id: 'b', label: 'b_type', count: 2 },
    { id: 'a', label: 'a_type', count: 5 },
  ],
};

function editor(target: IFilterTarget, picked?: string) {
  const controller = new GridController<Row>({
    schema: SCHEMA,
    context: { dataType: 'test' },
    defaultPageSize: 20,
  });
  if (picked) {
    controller.store.dispatch({
      type: GridActionType.SetFilter,
      columnId: 'type',
      entry: {
        columnId: 'type',
        operator: OperatorId.Eq,
        targetId: target.id,
        value: { kind: FilterValueKind.Text, text: picked },
      },
    });
  }
  render(
    <QueryClientProvider client={new QueryClient()}>
      <FilterEditor
        ctx={{
          controller: controller as unknown as IFilterEditorContext['controller'],
          operators: createDefaultOperatorRegistry(),
          facets,
        }}
        filterKey="type"
        label="Type"
        targets={[target]}
        onClose={() => {}}
      />
    </QueryClientProvider>
  );
}

const target = (pickExact?: boolean): IFilterTarget => ({
  id: 'default',
  label: 'Type',
  field: 'workflow_type',
  operators: [OperatorId.Eq],
  options: {
    kind: FilterOptionsKind.Facets,
    formatLabel: (label) => label.toUpperCase(),
    pickExact,
  },
});

describe('FilterEditor — an exact match on facet options', () => {
  it('picks one bucket from a list, named by formatLabel', () => {
    editor(target(true), 'a_type');

    expect(screen.queryByTestId('column-filter-value')).toBeNull();
    expect(screen.getByTestId('column-filter-pick')).toHaveTextContent('A_TYPE');
  });

  it('still types the value without pickExact', () => {
    editor(target());

    expect(screen.getByTestId('column-filter-value')).toBeTruthy();
    expect(screen.queryByTestId('column-filter-pick')).toBeNull();
  });
});
