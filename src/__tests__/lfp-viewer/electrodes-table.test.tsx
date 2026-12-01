import { render } from '@testing-library/react';
import { act } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ComponentProps } from 'react';
import type { NodesGrid } from '@/features/circuit-nodes/components/nodes-grid';

type TGridProps = ComponentProps<typeof NodesGrid>;

const fixtures = vi.hoisted(() => ({ grid: vi.fn() }));

vi.mock('@/features/circuit-nodes/components/nodes-grid', () => ({
  NodesGrid: (props: unknown) => {
    fixtures.grid(props);
    return null;
  },
  defaultVisibleColumnSet: (columns: { name: string }[]) => new Set(columns.map((c) => c.name)),
}));

import { contactCardRows, ElectrodesTable } from '@/features/lfp-viewer/electrodes-table';

const lastGrid = () => fixtures.grid.mock.calls.at(-1)?.[0] as TGridProps;

function table(props: Partial<ComponentProps<typeof ElectrodesTable>> = {}) {
  return (
    <ElectrodesTable
      contacts={3}
      statNames={[]}
      stats={new Float32Array(0)}
      shares={null}
      positions={null}
      blocks={null}
      ticked={[]}
      onTick={() => {}}
      onTickAll={() => {}}
      reset={{ picked: false, onReset: () => {} }}
      selectedContact={null}
      {...props}
    />
  );
}

describe('ElectrodesTable', () => {
  beforeEach(() => fixtures.grid.mockClear());

  it('ticks a clicked row, as a voltage report does, and leaves the selection to the traces', () => {
    const onTick = vi.fn();
    render(table({ onTick }));

    act(() => lastGrid().onRowClick?.(2));

    expect(onTick).toHaveBeenCalledWith(2);
    expect(lastGrid().focusRow).toBeUndefined();
  });

  it('marks the selected contact and brings each new selection into view', () => {
    const { rerender } = render(table({ selectedContact: 1 }));
    expect(lastGrid().markedNodeId).toBe(1);
    const first = lastGrid().focusRow;
    expect(first?.nodeId).toBe(1);

    rerender(table({ selectedContact: 2 }));

    expect(lastGrid().focusRow?.nodeId).toBe(2);
    expect(lastGrid().focusRow?.key).not.toBe(first?.key);
  });
  it('ticks every contact the filter shows from the tick atop the column, and unticks them once all are', () => {
    const onTickAll = vi.fn();
    const { rerender } = render(table({ onTickAll, ticked: [2] }));
    expect(lastGrid().pickAll?.state).toBe('some');

    act(() => lastGrid().pickAll?.onToggle());
    expect(onTickAll).toHaveBeenLastCalledWith([0, 1, 2], false);

    act(() =>
      lastGrid().onFilterModelChange?.({
        contact: { filterType: 'number', type: 'lessThan', filter: '2' },
      })
    );
    expect(lastGrid().filteredCount).toBe(2);
    act(() => lastGrid().pickAll?.onToggle());
    expect(onTickAll).toHaveBeenLastCalledWith([0, 1], false);

    rerender(table({ onTickAll, ticked: [0, 1] }));
    expect(lastGrid().pickAll?.state).toBe('all');
    act(() => lastGrid().pickAll?.onToggle());
    expect(onTickAll).toHaveBeenLastCalledWith([0, 1], true);
  });

  it('writes the contacts the filter keeps as CSV, in the sort and columns asked for', async () => {
    render(table());
    const parts: string[] = [];

    await lastGrid().exportCsv(
      {
        sort: [{ column: 'contact', direction: 'desc' }],
        filter: { contact: { filterType: 'number', type: 'greaterThan', filter: '0' } },
        columns: ['contact'],
      },
      (part) => {
        parts.push(new TextDecoder().decode(part));
        return true;
      }
    );

    expect(parts.join('')).toBe('contact\r\n2\r\n1\r\n');
  });
});

describe('ElectrodesTable as CSV', () => {
  it('writes statistics as the table shows them', async () => {
    render(table({ contacts: 1, statNames: ['min'], stats: Float32Array.of(-12.3) }));
    const parts: string[] = [];

    await lastGrid().exportCsv({ columns: ['contact', 'min'] }, (part) => {
      parts.push(new TextDecoder().decode(part));
      return true;
    });

    expect(parts.join('')).toBe('contact,min\r\n0,-12.3\r\n');
  });
});

describe('contactCardRows', () => {
  it("lists a contact's row of the table: where it is, its share and its statistics, in the table's order", () => {
    const rows = contactCardRows(1, {
      statNames: ['ptp', 'min'],
      stats: Float32Array.of(9, -9, 1.26, -0.44),
      shares: Float32Array.of(0.1, 0.25),
      positions: Float32Array.of(0, 0, 0, 4214.4, -1309.6, -2110),
    });

    expect(rows).toEqual([
      { label: 'Position (µm)', value: '4214, -1310, -2110' },
      { label: 'Share', value: '25 %' },
      { label: 'Min', value: '-0.4 µV' },
      { label: 'P–p', value: '1.3 µV' },
    ]);
  });

  it('leaves out what the report does not hold', () => {
    expect(
      contactCardRows(0, {
        statNames: [],
        stats: new Float32Array(0),
        shares: null,
        positions: null,
      })
    ).toEqual([]);
  });
});
