import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render } from '@testing-library/react';
import { Activity, useEffect, useMemo, useState } from 'react';
import { describe, expect, it } from 'vitest';

import {
  createDefaultOperatorRegistry,
  GridController,
  SelectionMode,
} from '@/features/data-grid/core';
import { CellRendererRegistry } from '@/features/data-grid/react/cell-renderer-registry';
import { DataGrid } from '@/features/data-grid/react/data-grid';
import { createSelectionPersistence } from '@/features/data-grid/react/persistence/storage-persistence';
import { useConnectedController } from '@/features/data-grid/react/use-grid-state';

import type { IGridDataSource, IGridSchema } from '@/features/data-grid/core';

interface Row {
  id: string;
  name: string;
}

const schema: IGridSchema<Row> = {
  id: 't',
  getRowId: (r) => r.id,
  columns: [{ id: 'name', header: 'Name', getValue: (r) => r.name }],
};
const source: IGridDataSource<Row> = { fetch: async () => ({ rows: [], total: 0 }) };
const PICKED: Row = { id: 'x', name: 'X' };
const forms: Record<string, Row[]> = {};

function Picker({ name, initial }: { name: string; initial: Row[] }) {
  const [selected, setSelected] = useState(initial);
  useEffect(() => {
    forms[name] = selected;
  }, [name, selected]);
  const controller = useMemo(
    () =>
      new GridController<Row>({
        schema,
        context: { dataType: 't' },
        instanceKey: `picker/${name}`,
        persistence: [createSelectionPersistence('hidden-page-basket')],
        defaultPageSize: 30,
      }),
    [name]
  );
  useConnectedController(controller);
  return (
    <DataGrid<Row>
      controller={controller}
      dataSource={source}
      renderer={() => null}
      operators={createDefaultOperatorRegistry()}
      cellRenderers={new CellRendererRegistry()}
      queryKey={['t', name]}
      showColumnChooser={false}
      selection={{ mode: SelectionMode.Multi, selectedRows: selected, onChange: setSelected }}
    />
  );
}

function App({ page }: { page: 'a' | 'b' }) {
  return (
    <>
      <Activity mode={page === 'a' ? 'visible' : 'hidden'}>
        <Picker name="a" initial={[PICKED]} />
      </Activity>
      {page === 'b' && <Picker name="b" initial={[]} />}
    </>
  );
}

describe('a picker page kept hidden by Cache Components', () => {
  it('keeps its picks after another picker emptied the shared basket', async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const view = render(
      <QueryClientProvider client={qc}>
        <App page="a" />
      </QueryClientProvider>
    );
    for (const page of ['b', 'a'] as const) {
      await act(async () => {
        view.rerender(
          <QueryClientProvider client={qc}>
            <App page={page} />
          </QueryClientProvider>
        );
        await new Promise((r) => setTimeout(r, 50));
      });
    }

    expect(forms.b).toEqual([]);
    expect(forms.a).toEqual([PICKED]);
  });
});
