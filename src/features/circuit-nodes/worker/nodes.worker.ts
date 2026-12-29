import * as Comlink from 'comlink';

import { ColumnKindDict } from '@/features/circuit-nodes/types';
import { NodesReader } from '@/features/circuit-nodes/worker/nodes-reader';

import type {
  ColumnValues,
  CsvPartHandler,
  CsvRequest,
  DerivedColumn,
  DownloadProgress,
  FilterModel,
  GetRowsRequest,
  GetRowsResponse,
  NodeGeometry,
  NodeGeometryOptions,
  OpenRequest,
  OpenResponse,
  SortItem,
  TDownloadRequestBuilder,
  TOfferedProperties,
  TPositionsHandler,
  TPropertyFilter,
} from '@/features/circuit-nodes/types';

let reader: NodesReader | null = null;
let opening: Promise<NodesReader> | null = null;
let report: ((progress: DownloadProgress) => void) | undefined;
const waiting = new Set<TPositionsHandler>();
const starts: ((opening: Promise<NodesReader>) => void)[] = [];

function opened(): NodesReader {
  if (!reader) throw new Error('NodesSession not initialized; call open() first');
  return reader;
}

const api = {
  async open(
    opts: OpenRequest,
    onProgress?: (progress: DownloadProgress) => void,
    request: TDownloadRequestBuilder = async () => opts
  ): Promise<OpenResponse> {
    await api.close();
    report = onProgress;
    opening = NodesReader.open(opts, { onProgress, request, waiting });
    for (const start of starts.splice(0)) start(opening);
    reader = await opening;
    return { rowCount: reader.session.rowCount, columns: reader.session.columns };
  },

  async getPositions(onPart: TPositionsHandler): Promise<void> {
    const hand: TPositionsHandler = (geometry) =>
      onPart(Comlink.transfer(geometry, [geometry.positions.buffer as ArrayBuffer]));
    waiting.add(hand);
    try {
      const asked = await (opening ??
        new Promise<NodesReader>((resolve) => {
          starts.push(resolve);
        }));
      await asked.positions(hand);
    } finally {
      waiting.delete(hand);
    }
  },

  async getRows(req: GetRowsRequest): Promise<GetRowsResponse> {
    const asked = opened();
    const reads = asked.session.readsOf(req);
    const rows = { start: Math.max(0, req.start), end: req.end };
    return asked.read({ ...reads, rows }, (session) => session.getRows(req));
  },

  /** Hands `onPart` the session's CSV a part at a time, each transferred, until it is whole or told to stop. */
  async exportCsv(request: CsvRequest, onPart: CsvPartHandler): Promise<void> {
    const exported = opened();
    for await (const { part, done, total } of exported.csvParts(request)) {
      const more = await onPart(Comlink.transfer(part, [part.buffer]), done, total);
      if (!more) return;
      if (reader !== exported) throw new Error('The nodes were closed before their CSV was whole');
    }
  },

  async getColumn(name: string): Promise<ColumnValues> {
    const column = await opened().read({ whole: [name] }, (session) =>
      session.getColumnValues(name)
    );
    // Transferred rather than cloned, as `getGeometry` does. A categorical
    // column travels as its library plus one Uint32 per node, not a string per
    // node. `getColumnValues` returns fresh arrays, so detaching them does not
    // touch the session's column cache.
    if (column.kind === ColumnKindDict.Categorical) {
      return Comlink.transfer(column, [column.indices.buffer as ArrayBuffer]);
    }
    if (column.kind === ColumnKindDict.Numeric) {
      return Comlink.transfer(column, [column.values.buffer as ArrayBuffer]);
    }
    return column;
  },

  async neuronSetFilter(
    cells: Uint32Array,
    offered: TOfferedProperties
  ): Promise<TPropertyFilter | null> {
    const asked = opened();
    const whole = asked.session.columns
      .filter(
        ({ name, kind }) => kind === ColumnKindDict.Categorical && Object.hasOwn(offered, name)
      )
      .map(({ name }) => name);
    return asked.read({ whole }, (session) => session.neuronSetFilter(cells, offered));
  },

  async setDerivedColumns(owner: string, columns: DerivedColumn[]): Promise<void> {
    opened().session.setDerivedColumns(owner, columns);
  },

  async getFilteredIndices(filter: FilterModel): Promise<Uint32Array | null> {
    const asked = opened();
    const indices = await asked.read(asked.session.readsOf({ filter }), (session) =>
      session.getFilteredIndices(filter)
    );
    return indices ? Comlink.transfer(indices, [indices.buffer as ArrayBuffer]) : null;
  },

  async getRowIndex(nodeId: number, sort: SortItem[], filter: FilterModel): Promise<number> {
    const asked = opened();
    return asked.read(asked.session.readsOf({ sort, filter }), (session) =>
      session.getRowIndex(nodeId, sort, filter)
    );
  },

  async getRowOrder(sort: SortItem[], filter: FilterModel): Promise<Uint32Array | null> {
    const asked = opened();
    const order = await asked.read(asked.session.readsOf({ sort, filter }), (session) =>
      session.getRowOrder(sort, filter)
    );
    return order ? Comlink.transfer(order, [order.buffer as ArrayBuffer]) : null;
  },

  async getGeometry(options?: NodeGeometryOptions): Promise<NodeGeometry> {
    const asked = opened();
    const geometry = await asked.read(
      { whole: asked.session.geometryColumns(options) },
      (session) => session.getGeometry(options),
      report
    );
    // Transferred, not cloned: at region scale these arrays are tens of
    // megabytes. Detaching them here is safe because `getGeometry` packs fresh
    // arrays on every call rather than handing out a cached one.
    const buffers: ArrayBuffer[] = [geometry.positions.buffer as ArrayBuffer];
    if (geometry.orientations) buffers.push(geometry.orientations.buffer as ArrayBuffer);
    return Comlink.transfer(geometry, buffers);
  },

  async close(): Promise<void> {
    const closed = reader;
    reader = null;
    opening = null;
    await closed?.close();
  },
};

export type NodesWorkerApi = typeof api;

Comlink.expose(api);
