import * as Comlink from 'comlink';

import { ColumnKindDict } from '@/features/circuit-nodes/types';
import { NodesSession } from '@/features/circuit-nodes/worker/nodes-h5';
import { CIRCUIT_H5_CACHE } from '@/utils/h5/caches';
import { fetchToFS, unlinkFromFS } from '@/utils/h5/fs';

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
  TOfferedProperties,
  TPropertyFilter,
} from '@/features/circuit-nodes/types';

let session: NodesSession | null = null;

const api = {
  async open(
    opts: OpenRequest,
    onProgress?: (progress: DownloadProgress) => void
  ): Promise<OpenResponse> {
    if (session) {
      session.close();
      await unlinkFromFS(session.filename);
      session = null;
    }
    const { filename } = await fetchToFS({
      url: opts.url,
      headers: opts.headers,
      fileKey: opts.fileKey,
      cache: CIRCUIT_H5_CACHE,
      onProgress,
    });
    session = new NodesSession(filename, opts.populationKey);
    return { rowCount: session.rowCount, columns: session.columns };
  },

  async getRows(req: GetRowsRequest): Promise<GetRowsResponse> {
    if (!session) throw new Error('NodesSession not initialized; call open() first');
    return session.getRows(req);
  },

  /** Hands `onPart` the session's CSV a part at a time, each transferred, until it is whole or told to stop. */
  async exportCsv(request: CsvRequest, onPart: CsvPartHandler): Promise<void> {
    const exported = session;
    if (!exported) throw new Error('NodesSession not initialized; call open() first');
    for (const { part, done, total } of exported.csvParts(request)) {
      const more = await onPart(Comlink.transfer(part, [part.buffer]), done, total);
      if (!more) return;
      if (session !== exported) throw new Error('The nodes were closed before their CSV was whole');
    }
  },

  async getColumn(name: string): Promise<ColumnValues> {
    if (!session) throw new Error('NodesSession not initialized; call open() first');
    const column = session.getColumnValues(name);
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
    if (!session) throw new Error('NodesSession not initialized; call open() first');
    return session.neuronSetFilter(cells, offered);
  },

  async setDerivedColumns(owner: string, columns: DerivedColumn[]): Promise<void> {
    if (!session) throw new Error('NodesSession not initialized; call open() first');
    session.setDerivedColumns(owner, columns);
  },

  async getFilteredIndices(filter: FilterModel): Promise<Uint32Array | null> {
    if (!session) throw new Error('NodesSession not initialized; call open() first');
    const indices = session.getFilteredIndices(filter);
    return indices ? Comlink.transfer(indices, [indices.buffer as ArrayBuffer]) : null;
  },

  async getRowIndex(nodeId: number, sort: SortItem[], filter: FilterModel): Promise<number> {
    if (!session) throw new Error('NodesSession not initialized; call open() first');
    return session.getRowIndex(nodeId, sort, filter);
  },

  async getRowOrder(sort: SortItem[], filter: FilterModel): Promise<Uint32Array | null> {
    if (!session) throw new Error('NodesSession not initialized; call open() first');
    const order = session.getRowOrder(sort, filter);
    return order ? Comlink.transfer(order, [order.buffer as ArrayBuffer]) : null;
  },

  async getGeometry(options?: NodeGeometryOptions): Promise<NodeGeometry> {
    if (!session) throw new Error('NodesSession not initialized; call open() first');
    const geometry = session.getGeometry(options);
    // Transferred, not cloned: at region scale these arrays are tens of
    // megabytes. Detaching them here is safe because `getGeometry` packs fresh
    // arrays on every call rather than handing out a cached one.
    const buffers: ArrayBuffer[] = [geometry.positions.buffer as ArrayBuffer];
    if (geometry.orientations) buffers.push(geometry.orientations.buffer as ArrayBuffer);
    return Comlink.transfer(geometry, buffers);
  },

  async close(): Promise<void> {
    if (!session) return;
    const fname = session.filename;
    session.close();
    session = null;
    await unlinkFromFS(fname);
  },
};

export type NodesWorkerApi = typeof api;

Comlink.expose(api);
