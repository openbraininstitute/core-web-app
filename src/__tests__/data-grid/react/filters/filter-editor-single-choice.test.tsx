import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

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
  columns: [{ id: 'x', header: 'X' }],
};

const facets = {
  workflow_type: [
    { id: 'b', label: 'b_type', count: 2 },
    { id: 'a', label: 'a_type', count: 5 },
  ],
};

function editor(
  target: IFilterTarget,
  picked?: { operator: string; value: unknown },
  withFacets = true,
  facetsUnavailable = false
) {
  const controller = new GridController<Row>({
    schema: SCHEMA,
    context: { dataType: 'test' },
    defaultPageSize: 20,
  });
  if (picked) {
    controller.store.dispatch({
      type: GridActionType.SetFilter,
      columnId: 'x',
      entry: {
        columnId: 'x',
        operator: picked.operator,
        targetId: target.id,
        value: picked.value as never,
      },
    });
  }
  const onClose = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <FilterEditor
        ctx={{
          controller: controller as unknown as IFilterEditorContext['controller'],
          operators: createDefaultOperatorRegistry(),
          facets: withFacets ? facets : undefined,
          facetsUnavailable,
        }}
        filterKey="x"
        label="X"
        targets={[target]}
        onClose={onClose}
      />
    </QueryClientProvider>
  );
  return { controller, onClose, filter: () => controller.store.getSnapshot().filters.x };
}

const facetTarget = (
  pickExact?: boolean,
  operators: string[] = [OperatorId.Eq]
): IFilterTarget => ({
  id: 'default',
  label: 'Type',
  field: 'workflow_type',
  operators,
  options: {
    kind: FilterOptionsKind.Facets,
    formatLabel: (label) => label.toUpperCase(),
    pickExact,
  },
});

const staticTarget: IFilterTarget = {
  id: 'default',
  label: 'Origin',
  field: 'origin',
  operators: [OperatorId.Eq],
  options: {
    kind: FilterOptionsKind.Static,
    items: [
      { id: 'in_vivo', label: 'In vivo' },
      { id: 'in_vitro', label: 'In vitro' },
    ],
  },
};

const booleanTarget: IFilterTarget = {
  id: 'default',
  label: 'Stochastic',
  field: 'is_stochastic',
  operators: [OperatorId.Bool],
};

const choices = () => screen.getAllByTestId('column-filter-choice');
const choice = (label: string) => choices().find((c) => c.textContent?.includes(label));

describe('FilterEditor — one value from a list', () => {
  it('lists the facet buckets, named by formatLabel, with the picked one ticked', () => {
    editor(facetTarget(true), {
      operator: OperatorId.Eq,
      value: { kind: FilterValueKind.Text, text: 'a_type' },
    });

    expect(choices().map((c) => c.textContent)).toEqual(['B_TYPE2', 'A_TYPE5']);
    expect(choice('A_TYPE')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByTestId('column-filter-apply')).toBeNull();
    expect(screen.getByTestId('column-filter-reset')).toBeTruthy();
  });

  it('applies a value with one click, and closes', () => {
    const { filter, onClose } = editor(facetTarget(true));

    fireEvent.click(choice('B_TYPE') as HTMLElement);

    expect(filter()?.value).toEqual({ kind: FilterValueKind.Text, text: 'b_type' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does the same for a static list', () => {
    const { filter, onClose } = editor(staticTarget);

    fireEvent.click(choice('In vitro') as HTMLElement);

    expect(filter()?.value).toEqual({ kind: FilterValueKind.Text, text: 'in_vitro' });
    expect(onClose).toHaveBeenCalled();
  });

  it('does the same for yes or no, and Reset clears it', () => {
    const { filter, onClose } = editor(booleanTarget);

    expect(choices().map((c) => c.textContent)).toEqual(['Yes', 'No']);
    fireEvent.click(choice('No') as HTMLElement);
    expect(filter()?.value).toEqual({ kind: FilterValueKind.Boolean, value: false });
    expect(onClose).toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('column-filter-reset'));
    expect(filter()).toBeUndefined();
  });

  it('still types the value of facets without pickExact, and applies it with Apply', () => {
    editor(facetTarget());

    expect(screen.getByTestId('column-filter-value')).toBeTruthy();
    expect(screen.queryByTestId('column-filter-choice')).toBeNull();
    expect(screen.getByTestId('column-filter-apply')).toBeTruthy();
  });

  it('types the value of a pickExact facet under an operator other than eq', () => {
    editor(facetTarget(true, [OperatorId.Ilike, OperatorId.Eq]));

    expect(screen.getByTestId('column-filter-value')).toBeTruthy();
    expect(screen.queryByTestId('column-filter-choice')).toBeNull();
    expect(screen.getByTestId('column-filter-apply')).toBeTruthy();
  });

  it('renders the sub/sup markup of a label, as the multi-pick list does', () => {
    editor({
      ...staticTarget,
      options: {
        kind: FilterOptionsKind.Static,
        items: [{ id: 'kv10_1', label: 'K<SUB>v</SUB>10.1' }],
      },
    });

    expect(choices()[0].textContent).toBe('Kv10.1');
    expect(choices()[0].querySelector('sub')?.textContent).toBe('v');
  });

  it('shows Loading, not No options, until the facets arrive', () => {
    editor(facetTarget(true), undefined, false);

    expect(screen.getByText('Loading…')).toBeTruthy();
    expect(screen.queryByTestId('column-filter-no-options')).toBeNull();
  });

  it('says the options could not load when no facets will come', () => {
    editor(facetTarget(true), undefined, false, true);

    expect(screen.getByTestId('column-filter-options-error').textContent).toBe(
      "Couldn't load the options"
    );
    expect(screen.queryByText('Loading…')).toBeNull();
    expect(screen.getByTestId('column-filter-reset')).toBeTruthy();
  });

  it('lists the buckets it has, even when a later facets request failed', () => {
    editor(facetTarget(true), undefined, true, true);

    expect(choices().map((c) => c.textContent)).toEqual(['B_TYPE2', 'A_TYPE5']);
  });
});
