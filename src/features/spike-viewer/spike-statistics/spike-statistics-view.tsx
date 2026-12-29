'use client';

import { Empty, Spin } from 'antd';
import { atom, useAtom, useAtomValue } from 'jotai';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';

import { KeptNodesGrid } from '@/features/circuit-nodes/components/kept-nodes-grid';
import {
  KeptNodesGridPlaceholder,
  KeptTablePlaceholder,
} from '@/features/circuit-nodes/components/kept-table';
import {
  TableOrMatrix,
  useTableMatrixView,
} from '@/features/circuit-nodes/connectivity/table-matrix';
import { useMatrixPin } from '@/features/circuit-nodes/connectivity/use-matrix-pin';
import { nodesSessionKey, useNodesWorker } from '@/features/circuit-nodes/hooks/use-nodes-worker';
import { useTableTicks } from '@/features/circuit-nodes/hooks/use-table-ticks';
import { NodesSessionStatus } from '@/features/circuit-nodes/types';
import { useNeuronSetColumns } from '@/features/spike-viewer/neuron-set-columns';
import { pcaBins } from '@/features/spike-viewer/spike-statistics/pca';
import { pcaFigure } from '@/features/spike-viewer/spike-statistics/pca-figure';
import {
  PcaControls,
  PcaPartialBinControl,
  PcaPointsControl,
  PcaSpreadControl,
  PsthControls,
  pcaBinAtom,
  pcaPartialBinAtom,
  pcaPointsAtom,
  pcaSpreadAtom,
  psthOptionsAtom,
} from '@/features/spike-viewer/spike-statistics/plot-controls';
import { SPIKE_STATISTICS } from '@/features/spike-viewer/spike-statistics/statistics';
import {
  PlotsOverTable,
  pinnedStatisticColumns,
  StatisticsPlots,
} from '@/features/spike-viewer/spike-statistics/statistics-plots';
import { psthSeriesFigure } from '@/features/spike-viewer/spike-statistics/time-course-figures';
import { WindowChip } from '@/features/spike-viewer/spike-statistics/window-chip';
import { PILL_CLASS } from '@/ui/molecules/select/pill-select';

import type { IDatasource } from 'ag-grid-community';
import type { ReactNode } from 'react';
import type { ICircuit } from '@/api/entitycore/types/entities/circuit';
import type { QuickFilter } from '@/features/circuit-nodes/components/nodes-grid';
import type { SceneMatrix } from '@/features/circuit-nodes/connectivity/table-matrix';
import type { ScopedFilter, ScopedTicks } from '@/features/circuit-nodes/hooks/use-table-ticks';
import type {
  CsvExport,
  FilterModel,
  ParsedCircuitConfig,
  SortItem,
} from '@/features/circuit-nodes/types';
import type { TimeCursor } from '@/features/sonata-viewer/time-cursor';
import type { TimelineEvent } from '@/features/spike-viewer/config-timeline';
import type { SpikeSession } from '@/features/spike-viewer/hooks/use-spike-session';
import type { SpikeStatistics } from '@/features/spike-viewer/spike-statistics/statistics';
import type {
  CellPlot,
  TimeCourse,
} from '@/features/spike-viewer/spike-statistics/statistics-plots';

type Props = {
  circuit: ICircuit;
  circuitConfig: ParsedCircuitConfig | undefined;
  populationName: string | undefined;
  /** The file's worker, which works out the population's statistics, PSTHs and PCAs from its spikes. */
  spikes: SpikeSession | null;
  /** The run's span, in ms, which the rates are over. */
  timeRange: { min: number; max: number };
  color: string;
  /** Only the table, where the plots are out of view. */
  tableOnly?: boolean;
  /**
   * Where the plots go when the host lays them out apart from the table, as
   * the results layout's panel does; only the table renders in place then.
   */
  plotsTarget?: HTMLElement | null;
  /**
   * The cells a raster and replay beside the table should show, by node index,
   * once worked out: the ticked rows, else those the filter keeps; null for all.
   */
  onShownCellsChange?: (cells: Uint32Array | null) => void;
  /** Told the node index of the table row under the pointer, and null when it leaves. */
  onHoveredCellChange?: (cell: number | null) => void;
  /** A cell to bring into view in the table, such as one clicked in the scene; a new key asks again. */
  focusedCell?: { nodeId: number; key: number };
  /** The cell clicked in the scene or the raster, whose row stays marked until it is let go. */
  heldCell?: number | null;
  /** The span of time the raster is zoomed to, which the statistics are then over; null for the run. */
  windowTime?: [number, number] | null;
  /** The cells of the rows the raster is zoomed to, a flag per node index, which the table keeps. */
  windowCells?: Uint8Array | null;
  /** Zooms the raster back out, for the table's own way back to everything. */
  onClearWindow?: () => void;
  /** A reset asked for from outside the table, such as the 3D view's: a new number each time. */
  resetRequest?: number;
  /** The config's timings and the player's time, marked over the PSTHs as over the raster. */
  events?: readonly TimelineEvent[];
  timeCursor?: TimeCursor;
  /** At the start of the table's header, such as the population on show. */
  headerStart?: ReactNode;
  /** Told of a connectivity matrix in the table's place, for the scene beside it. */
  onMatrixChange?: (matrix: SceneMatrix | undefined) => void;
};

/** The raster window's cells, as a column of the session's, filtered on out of sight. */
const WINDOW_COLUMN = 'raster:window';
const IN_WINDOW: FilterModel = {
  [WINDOW_COLUMN]: { filterType: 'number', type: 'equals', filter: '1' },
};

/** The statistics, held against the table's right edge. */
const PINNED_COLUMNS = pinnedStatisticColumns(SPIKE_STATISTICS);

/** One click to the cells that fired at all. */
const SPIKING_FILTER: readonly QuickFilter[] = [
  {
    label: 'Spiking',
    title: 'Only the cells with at least one spike',
    model: {
      [SPIKE_STATISTICS.find((s) => s.key === 'count')?.column ?? 'spikes:count']: {
        filterType: 'number',
        type: 'greaterThan',
        filter: '0',
      },
    },
  },
];

/**
 * The ticks and the filter outlive the view, tagged with their session: picking
 * another simulation of the campaign mounts it anew over the same cells.
 */
const ticksAtom = atom<ScopedTicks | undefined>(undefined);
const filterAtom = atom<ScopedFilter | undefined>(undefined);

/**
 * A population's spiking, cell by cell: distributions grouped by a node
 * property, and the nodes table with each cell's statistics pinned to its
 * right half.
 *
 * The statistics go into the nodes session as columns of its own, so they sort,
 * filter and page like the file's, and the plot reads the same filters: narrow
 * the table to one layer and the violins are that layer's.
 */
export function SpikeStatisticsView({
  circuit,
  circuitConfig,
  populationName,
  spikes,
  timeRange,
  color,
  tableOnly = false,
  plotsTarget,
  onShownCellsChange,
  onHoveredCellChange,
  focusedCell,
  heldCell = null,
  windowTime = null,
  windowCells = null,
  onClearWindow,
  resetRequest,
  events,
  timeCursor,
  headerStart,
  onMatrixChange,
}: Props) {
  const matrixView = useTableMatrixView(circuit);
  // The matrix's way back to every neuron: the table's own reset, which it is still there for.
  const [matrixResets, setMatrixResets] = useState(0);
  const nodePopulation = circuitConfig?.nodes.find((n) => n.name === populationName);
  // What everything read from the session is tagged with, so nothing a previous
  // population left behind - a column, a filter, its rows - is read against this one.
  const sessionKey = nodePopulation
    ? nodesSessionKey(circuit.id, circuitConfig?.circuitAssetId ?? '', nodePopulation.name)
    : '';
  const {
    status,
    rowCount,
    filteredCount,
    columns,
    datasource,
    exportCsv,
    error,
    getColumn,
    setDerivedColumns,
    getFilteredIndices,
    getRowIndex,
    retry: retryNodes,
  } = useNodesWorker({
    enabled: nodePopulation !== undefined,
    circuitId: circuit.id,
    circuitAssetId: circuitConfig?.circuitAssetId ?? '',
    population: nodePopulation,
  });
  const ready = status === NodesSessionStatus.Ready;

  // Over the raster's span of time where it is zoomed to one, else the run's,
  // worked out by the file's worker and kept with what they were worked out for.
  const windowMin = windowTime ? windowTime[0] : timeRange.min;
  const windowMax = windowTime ? windowTime[1] : timeRange.max;
  const [worked, setWorked] = useState<{
    spikes: SpikeSession;
    name: string;
    rowCount: number;
    min: number;
    max: number;
    statistics: SpikeStatistics;
  }>();
  useEffect(() => {
    if (!ready || !spikes || !populationName) return;
    let cancelled = false;
    spikes
      .statistics(populationName, rowCount, { min: windowMin, max: windowMax })
      .then((found) => {
        if (cancelled) return;
        setWorked({
          spikes,
          name: populationName,
          rowCount,
          min: windowMin,
          max: windowMax,
          statistics: found,
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [ready, spikes, populationName, rowCount, windowMin, windowMax]);
  const statistics =
    ready &&
    worked?.spikes === spikes &&
    worked.name === populationName &&
    worked.rowCount === rowCount &&
    worked.min === windowMin &&
    worked.max === windowMax
      ? worked.statistics
      : null;

  // The window's cells in the session, so the table can page only them.
  const [windowRegistered, setWindowRegistered] = useState<Uint8Array | null>(null);
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    const derived = windowCells
      ? [
          {
            name: WINDOW_COLUMN,
            values: Float64Array.from(windowCells, (inside) => (inside ? 1 : Number.NaN)),
          },
        ]
      : [];
    setDerivedColumns('raster-window', derived)
      .then(() => {
        if (!cancelled) setWindowRegistered(windowCells);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [ready, windowCells, setDerivedColumns]);
  const windowReady = windowCells !== null && windowRegistered === windowCells;
  const windowCount = useMemo(
    () => (windowCells ? windowCells.reduce((n, inside) => n + inside, 0) : 0),
    [windowCells]
  );
  // Where a cell falls among the rows the window leaves the table, not among them all.
  const rowInWindow = useCallback(
    (nodeId: number, sort: SortItem[], filter: FilterModel) =>
      getRowIndex(nodeId, sort, { ...filter, ...IN_WINDOW }),
    [getRowIndex]
  );
  const tableSource = useMemo<IDatasource | null>(() => {
    if (!datasource || !windowReady) return datasource;
    return {
      rowCount: windowCount,
      getRows: (params) =>
        datasource.getRows({
          ...params,
          filterModel: { ...(params.filterModel ?? {}), ...IN_WINDOW },
        }),
    };
  }, [datasource, windowReady, windowCount]);

  // Handed over as copies: the transfer detaches them, and the plot reads these.
  const [registered, setRegistered] = useState<SpikeStatistics | null>(null);
  useEffect(() => {
    if (!statistics) return;
    let cancelled = false;
    setDerivedColumns(
      'spike-statistics',
      SPIKE_STATISTICS.map((s) => ({ name: s.column, values: statistics[s.key].slice() }))
    )
      .then(() => {
        if (!cancelled) setRegistered(statistics);
      })
      // The session closed underneath; its next ready state sets them again.
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [statistics, setDerivedColumns]);
  const statsReady = statistics !== null && registered === statistics;

  // The table moves to a new raster window in one step, its rows and their
  // statistics together. The two are registered apart, and a table showing
  // the window's rows with the run's statistics, or the table from before
  // while they were worked out, read as its values flicking back. Until both
  // are in, the last settled table stands; only a session's first load waits
  // on the table kept from the view before.
  const settled =
    statsReady && registered !== null && tableSource !== null && (!windowCells || windowReady);
  const [shownTable, setShownTable] = useState<{
    session: string;
    source: IDatasource;
    rowCount: number;
    version: SpikeStatistics;
    windowed: boolean;
  }>();
  useEffect(() => {
    if (!settled || !registered || !tableSource) return;
    setShownTable({
      session: sessionKey,
      source: tableSource,
      rowCount: windowReady ? windowCount : rowCount,
      version: registered,
      windowed: windowReady,
    });
  }, [settled, registered, tableSource, sessionKey, windowReady, windowCount, rowCount]);
  const tableShown = shownTable?.session === sessionKey ? shownTable : null;
  const tableWindowed = tableShown?.windowed ?? false;
  const exportShown = useCallback<CsvExport>(
    (request, onPart) =>
      exportCsv(
        tableWindowed ? { ...request, filter: { ...request.filter, ...IN_WINDOW } } : request,
        onPart
      ),
    [exportCsv, tableWindowed]
  );

  // The config's neuron sets as columns of their own, ahead of the file's, so
  // they list right after its preferred ones, and offered to group by.
  const neuronSetColumns = useNeuronSetColumns({
    ready,
    sessionKey,
    population: nodePopulation?.name,
    rowCount,
    columns,
    getFilteredIndices,
    setDerivedColumns,
  });
  const tableColumns = useMemo(
    () => (columns && neuronSetColumns.length > 0 ? [...neuronSetColumns, ...columns] : columns),
    [columns, neuronSetColumns]
  );

  // A new population gets a new grid, whose filters start empty; so does this.
  // The same cells again, in another simulation, get theirs back. A click ticks
  // a row or unticks it, and the tick atop the column takes every row the table
  // lists: the filter's, within the raster window's cells.
  const ticksState = useAtom(ticksAtom);
  const filterState = useAtom(filterAtom);
  const {
    filterModel,
    setFilterModel,
    filterRows,
    filterError,
    ticked,
    toggleTick,
    pickAll,
    clearTicks,
    // What a raster and replay beside the table show: the ticked cells, else
    // the filter's. Only settled rows: between a filter and its rows, the last stands.
    shown: cellsOnShow,
  } = useTableTicks({
    scope: sessionKey,
    ready: statsReady,
    rowCount,
    getFilteredIndices,
    within: windowCells,
    ticksState,
    filterState,
  });
  useEffect(() => {
    if (cellsOnShow !== undefined) onShownCellsChange?.(cellsOnShow);
  }, [cellsOnShow, onShownCellsChange]);
  const matrixPin = useMatrixPin({
    scope: sessionKey,
    ready,
    rowCount,
    filterModel,
    setFilterModel,
    clearTicks,
    setDerivedColumns,
  });
  const gridColumns = useMemo(
    () =>
      tableColumns && matrixPin.columns.length > 0
        ? [...matrixPin.columns, ...tableColumns]
        : tableColumns,
    [tableColumns, matrixPin.columns]
  );
  // Another pathway under the same filter means other rows, which are paged in again.
  const statisticsVersion = tableShown?.version;
  const gridVersion = useMemo(
    () => ({ statistics: statisticsVersion, pathway: matrixPin.pinned }),
    [statisticsVersion, matrixPin.pinned]
  );

  // The plots are over the same cells as the raster and replay - the ticked
  // ones, else those the filter keeps - within the raster window's.
  const plotCells = useMemo(() => {
    if (cellsOnShow === undefined || !windowCells) return cellsOnShow;
    const source = cellsOnShow ?? Uint32Array.from({ length: rowCount }, (_, i) => i);
    return source.filter((cell) => windowCells[cell] === 1);
  }, [cellsOnShow, windowCells, rowCount]);

  // Shown at first: each group's firing over time, over the raster's window where there is one.
  const psth = useAtomValue(psthOptionsAtom);
  // Binned by the file's worker, drawn here.
  const timeCourse = useMemo<TimeCourse>(() => {
    const span: [number, number] = windowTime ?? [timeRange.min, timeRange.max];
    return {
      label: 'PSTHs',
      figure: (groups, groupLabel) =>
        spikes && populationName
          ? spikes
              .psth(populationName, groups, span, rowCount, psth)
              .then((series) => psthSeriesFigure(groups, series, span, groupLabel, color, psth))
          : null,
      controls: <PsthControls />,
      events,
      timeCursor,
    };
  }, [spikes, populationName, windowTime, timeRange, rowCount, color, psth, events, timeCursor]);

  // The cells' firing over time as points, placed by its principal components:
  // one analysis over every cell on show, coloured and grouped without changing it.
  const pcaBin = useAtomValue(pcaBinAtom);
  const pcaPartial = useAtomValue(pcaPartialBinAtom);
  const pcaSpread = useAtomValue(pcaSpreadAtom);
  const pcaPoints = useAtomValue(pcaPointsAtom);
  const cellPlots = useMemo<CellPlot[]>(() => {
    const span: [number, number] = windowTime ?? [timeRange.min, timeRange.max];
    const { partialMs } = pcaBins(span, pcaBin);
    const pca = (components: 2 | 3): CellPlot => ({
      value: `pca${components}d`,
      label: `${components}D PCA`,
      // Found by the file's worker, which keeps the last few, so regrouping asks it again for nothing.
      figure: ({ cells, ...split }) => {
        if (!spikes || !populationName) return null;
        const options = { ...split, spread: pcaSpread, points: pcaPoints };
        return spikes
          .pca(populationName, cells, rowCount, span, pcaBin, components, pcaPartial)
          .then((found) => found && pcaFigure(found, rowCount, options, color));
      },
      colourBy: true,
      // Grouped, the colours are the cells', so they go with them.
      coloursWhenGrouped: pcaPoints,
      controls: <PcaControls />,
      trailingControls: partialMs !== null && <PcaPartialBinControl />,
      groupControls: (
        <>
          <PcaSpreadControl threeD={components === 3} />
          <PcaPointsControl />
        </>
      ),
      empty: `Too few cells or bins with spikes for ${components} components`,
    });
    return [pca(2), pca(3)];
  }, [
    spikes,
    populationName,
    windowTime,
    timeRange,
    rowCount,
    color,
    pcaBin,
    pcaPartial,
    pcaSpread,
    pcaPoints,
  ]);

  if (!circuitConfig) {
    return (
      <KeptTablePlaceholder
        fallback={
          <Centered>
            <Empty description="Reading the circuit’s node populations…" />
          </Centered>
        }
      />
    );
  }
  if (!nodePopulation) {
    return (
      <Centered>
        <Empty
          description={`This circuit has no nodes for “${populationName}”, so there are no cells to list.`}
        />
      </Centered>
    );
  }

  const shownCells = plotCells ? plotCells.length : rowCount;
  const windowOn = windowTime !== null || windowCells !== null;

  const summary = statsReady && (
    <span className="whitespace-nowrap text-xs text-neutral-400">
      {shownCells.toLocaleString()} {shownCells === 1 ? 'cell' : 'cells'}
      {ticked.size > 0
        ? ' ticked'
        : filterRows
          ? ' in the table’s filter'
          : windowCells
            ? ' in the raster window'
            : ''}
      {filterError && (
        <span className="text-amber-700" title={filterError.message}>
          {' '}
          (the table’s filter could not be applied)
        </span>
      )}
    </span>
  );

  const table = (
    <TableOrMatrix
      view={matrixView}
      session={sessionKey}
      circuit={circuit}
      population={nodePopulation.name}
      rowCount={rowCount}
      cells={plotCells}
      nodeColumns={columns && { columns, getColumn }}
      onReset={() => setMatrixResets((n) => n + 1)}
      onMatrixChange={onMatrixChange}
      pin={matrixPin}
      headerStart={headerStart}
    >
      {error ? (
        <Centered>
          <Empty description={`The nodes could not be read: ${error.message}`}>
            <button type="button" className={PILL_CLASS} onClick={retryNodes}>
              Try again
            </button>
          </Empty>
        </Centered>
      ) : !tableShown || !columns ? (
        // The table kept from the view before, over the same cells, until this one's is ready.
        <KeptNodesGridPlaceholder
          session={sessionKey}
          fallback={
            <Centered>
              <Spin tip={ready ? 'Computing statistics…' : 'Loading nodes…'}>
                <div className="size-12" />
              </Spin>
            </Centered>
          }
        />
      ) : (
        <KeptNodesGrid
          session={sessionKey}
          downloadName={`${nodePopulation.name}-spike-statistics`}
          filterScope={`spikes:${matrixPin.key}`}
          columns={gridColumns ?? columns}
          rowCount={tableShown.rowCount}
          filteredCount={Object.keys(filterModel).length > 0 ? filteredCount : null}
          datasource={tableShown.source}
          exportCsv={exportShown}
          pinnedColumns={PINNED_COLUMNS}
          pinnedVersion={gridVersion}
          onFilterModelChange={setFilterModel}
          initialFilterModel={filterModel}
          onRowClick={toggleTick}
          selectedNodeIds={ticked}
          pickColumn
          pickAll={pickAll}
          reset={{
            picked: ticked.size > 0 || windowOn,
            onReset: () => {
              clearTicks();
              if (windowOn) onClearWindow?.();
            },
          }}
          headerStart={
            <>
              {matrixView.menu}
              {headerStart}
            </>
          }
          headerExtra={
            windowOn && (
              <WindowChip
                name="Raster window"
                title="The raster's zoom, which the table and statistics follow: click to see everything again"
                time={windowTime}
                cells={windowCells ? windowCount : null}
                onClear={onClearWindow}
              />
            )
          }
          onRowHover={onHoveredCellChange}
          quickFilters={SPIKING_FILTER}
          focusRow={focusedCell}
          rowIndexOf={tableShown.windowed ? rowInWindow : getRowIndex}
          markedNodeId={heldCell}
          resetRequest={(resetRequest ?? 0) + matrixResets}
        />
      )}
    </TableOrMatrix>
  );

  const plots = (
    <StatisticsPlots
      statistics={SPIKE_STATISTICS}
      values={statsReady ? registered : null}
      cells={plotCells}
      columns={tableColumns}
      ready={ready}
      sessionKey={sessionKey}
      getColumn={getColumn}
      color={color}
      spanMs={windowTime ? windowTime[1] - windowTime[0] : timeRange.max - timeRange.min}
      initialStatistic="rate"
      summary={summary}
      hidden={tableOnly}
      timeCourse={timeCourse}
      cellPlots={cellPlots}
    />
  );
  if (plotsTarget !== undefined) {
    return (
      <>
        {table}
        {plotsTarget && createPortal(plots, plotsTarget)}
      </>
    );
  }
  // One tree either way, the plots only left out: rebuilt elsewhere, the table
  // would lose its filters and its measured width.
  return <PlotsOverTable tableOnly={tableOnly} table={table} plots={plots} />;
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="flex h-full min-h-0 items-center justify-center">{children}</div>;
}
