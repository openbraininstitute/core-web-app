import * as Comlink from 'comlink';

import { config } from '@/config';
import { NodesSessionStatus } from '@/features/circuit-nodes/types';
import { REMOTE_READ_ERROR } from '@/utils/h5/download';

import type {
  ColumnMeta,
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
  SortItem,
  TDownloadRequestBuilder,
  TNodesSessionStatus,
  TOfferedProperties,
  TPositionsHandler,
  TPropertyFilter,
} from '@/features/circuit-nodes/types';
import type { NodesWorkerApi } from '@/features/circuit-nodes/worker/nodes.worker';

export interface NodesSessionState {
  status: TNodesSessionStatus;
  columns?: ColumnMeta[];
  rowCount: number;
  progress: DownloadProgress | null;
  error: Error | null;
}

/** A call ended because its nodes were closed before it was answered, as when the view is left. */
export class NodesClosedError extends Error {
  constructor() {
    super('The nodes were closed');
    this.name = 'NodesClosedError';
  }
}

function isUnreadable(error: unknown): error is Error {
  return error instanceof Error && error.name === REMOTE_READ_ERROR;
}

/**
 * Whether a call failed because its whole session ended: the nodes were closed, or their file can
 * no longer be read. The session's own state says so, and once it is open again the call can be
 * made again.
 */
export function endedWithSession(error: unknown): boolean {
  return error instanceof NodesClosedError || isUnreadable(error);
}

/** stable reference for "no session yet" so React reads don't loop on identity */
export const IDLE_SESSION_STATE: NodesSessionState = Object.freeze({
  status: NodesSessionStatus.Idle,
  columns: undefined,
  rowCount: 0,
  progress: null,
  error: null,
});

export interface NodesOpenParams {
  populationKey: string;
  /** builds the (short-lived, signed) download request; called once per open, and again when a link ends */
  buildRequest: TDownloadRequestBuilder;
}

/** keep a released (ref-count 0) session alive briefly so a StrictMode remount
 * or a quick table toggle reuses it instead of re-downloading. */
const DISPOSE_GRACE_MS = 1500;

interface Session {
  key: string;
  populationKey: string;
  worker: Worker | null;
  proxy: Comlink.Remote<NodesWorkerApi> | null;
  buildRequest: NodesOpenParams['buildRequest'];
  state: NodesSessionState;
  listeners: Set<() => void>;
  refCount: number;
  /** bumped on every (re)open and on disposal, so stale async results are dropped */
  epoch: number;
  disposed: boolean;
  disposeTimer: ReturnType<typeof setTimeout> | null;
  /** Ends each long call under way, which a worker that is gone would leave waiting. */
  callEnders: Set<(error: Error) => void>;
}

function createWorker(): Worker {
  return new Worker(new URL('../worker/nodes.worker.ts', import.meta.url), { type: 'module' });
}

/**
 * app registry of nodes-worker sessions, keyed by circuit + asset +
 * population (which uniquely identifies the SONATA file). The circuit table and
 * the colour-by dropdown consume the same key,
 * a different key — a different circuit/population, e.g. after switching workflow
 * is an independent session, so a new workflow always gets fresh data
 * and can never observe the previous circuit's.
 */
class NodesWorkerRegistry {
  private sessions = new Map<string, Session>();
  private spare: Worker | null = null;

  getState(key: string): NodesSessionState {
    return this.sessions.get(key)?.state ?? IDLE_SESSION_STATE;
  }

  getSessions(): Session[] {
    return Array.from(this.sessions.values());
  }

  subscribe(key: string, listener: () => void): () => void {
    const session = this.sessions.get(key);
    if (!session) return () => {};
    session.listeners.add(listener);
    return () => {
      session.listeners.delete(listener);
    };
  }

  prepareWorker(): void {
    if (this.spare) return;
    const worker = createWorker();
    worker.onerror = () => {
      if (this.spare === worker) this.spare = null;
    };
    this.spare = worker;
  }

  acquire(key: string, params: NodesOpenParams): void {
    let session = this.sessions.get(key);
    if (!session) {
      session = {
        key,
        populationKey: params.populationKey,
        worker: null,
        proxy: null,
        buildRequest: params.buildRequest,
        state: IDLE_SESSION_STATE,
        listeners: new Set(),
        refCount: 0,
        epoch: 0,
        disposed: false,
        disposeTimer: null,
        callEnders: new Set(),
      };
      this.sessions.set(key, session);
    }
    if (session.disposeTimer) {
      clearTimeout(session.disposeTimer);
      session.disposeTimer = null;
    }
    session.refCount += 1;
    // keep the freshest request builder around for retries (re-signs the URL)
    session.buildRequest = params.buildRequest;
    if (session.state.status === NodesSessionStatus.Idle) this.open(session);
  }

  release(key: string): void {
    const session = this.sessions.get(key);
    if (!session) return;
    session.refCount = Math.max(0, session.refCount - 1);
    if (session.refCount === 0 && !session.disposeTimer) {
      session.disposeTimer = setTimeout(() => this.dispose(session), DISPOSE_GRACE_MS);
    }
  }

  retry(key: string): void {
    const session = this.sessions.get(key);
    if (!session || session.state.status !== NodesSessionStatus.Error) return;
    this.open(session);
  }

  async getRows(key: string, req: GetRowsRequest): Promise<GetRowsResponse> {
    const session = this.sessions.get(key);
    if (!session?.proxy || session.state.status !== NodesSessionStatus.Ready) {
      throw new Error('Nodes worker not ready');
    }
    return this.watched(session, session.proxy.getRows(req));
  }

  exportCsv(key: string, request: CsvRequest, onPart: CsvPartHandler): Promise<void> {
    const session = this.sessions.get(key);
    if (!session?.proxy) return Promise.reject(new Error('Nodes worker not ready'));
    return this.untilClosed(session, session.proxy.exportCsv(request, Comlink.proxy(onPart)));
  }

  getColumn(key: string, name: string): Promise<ColumnValues> {
    const session = this.sessions.get(key);
    if (!session?.proxy) return Promise.reject(new Error('Nodes worker not ready'));
    return this.untilClosed<ColumnValues>(session, session.proxy.getColumn(name));
  }

  neuronSetFilter(
    key: string,
    cells: Uint32Array,
    offered: TOfferedProperties
  ): Promise<TPropertyFilter | null> {
    const session = this.sessions.get(key);
    if (!session?.proxy) return Promise.reject(new Error('Nodes worker not ready'));
    return this.untilClosed(session, session.proxy.neuronSetFilter(cells, offered));
  }

  private untilClosed<T>(session: Session, call: Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      session.callEnders.add(reject);
      this.watched(session, call)
        .then(resolve, reject)
        .finally(() => session.callEnders.delete(reject));
    });
  }

  private async watched<T>(session: Session, call: Promise<T>): Promise<T> {
    const { proxy } = session;
    try {
      return await call;
    } catch (error) {
      if (isUnreadable(error) && session.proxy === proxy) this.fail(session, error);
      throw error;
    }
  }

  /**
   * Hand the session one owner's columns computed outside the file, replacing
   * that owner's previous ones. The arrays are transferred, so the caller gives
   * up its copies. A reopened session starts without them, so a caller sets
   * them again whenever the state turns ready.
   */
  setDerivedColumns(key: string, owner: string, columns: DerivedColumn[]): Promise<void> {
    const session = this.sessions.get(key);
    if (!session?.proxy) return Promise.reject(new Error('Nodes worker not ready'));
    return session.proxy.setDerivedColumns(
      owner,
      Comlink.transfer(
        columns,
        columns.map((c) => ('values' in c ? c.values : c.indices).buffer as ArrayBuffer)
      )
    );
  }

  getFilteredIndices(key: string, filter: FilterModel): Promise<Uint32Array | null> {
    const session = this.sessions.get(key);
    if (!session?.proxy) return Promise.reject(new Error('Nodes worker not ready'));
    return this.watched(session, session.proxy.getFilteredIndices(filter));
  }

  getRowIndex(key: string, nodeId: number, sort: SortItem[], filter: FilterModel): Promise<number> {
    const session = this.sessions.get(key);
    if (!session?.proxy) return Promise.reject(new Error('Nodes worker not ready'));
    return this.watched(session, session.proxy.getRowIndex(nodeId, sort, filter));
  }

  getRowOrder(key: string, sort: SortItem[], filter: FilterModel): Promise<Uint32Array | null> {
    const session = this.sessions.get(key);
    if (!session?.proxy) return Promise.reject(new Error('Nodes worker not ready'));
    return this.watched(session, session.proxy.getRowOrder(sort, filter));
  }

  getGeometry(key: string, options?: NodeGeometryOptions): Promise<NodeGeometry> {
    const session = this.sessions.get(key);
    if (!session?.proxy) return Promise.reject(new Error('Nodes worker not ready'));
    return this.untilClosed(session, session.proxy.getGeometry(options)).finally(() => {
      if (session.state.progress) this.setState(session, { progress: null });
    });
  }

  getPositions(key: string, onPart: TPositionsHandler): Promise<void> {
    const session = this.sessions.get(key);
    if (!session?.proxy) return Promise.reject(new Error('Nodes worker not ready'));
    return this.untilClosed(session, session.proxy.getPositions(Comlink.proxy(onPart)));
  }

  private setState(session: Session, patch: Partial<NodesSessionState>): void {
    session.state = { ...session.state, ...patch };
    for (const listener of session.listeners) listener();
  }

  private async open(session: Session): Promise<void> {
    session.epoch += 1;
    const epoch = session.epoch;
    // discard any previous worker (e.g. on retry) before starting fresh
    this.teardownWorker(session);

    try {
      const worker = this.spare ?? createWorker();
      this.spare = null;
      const proxy = Comlink.wrap<NodesWorkerApi>(worker);
      session.worker = worker;
      session.proxy = proxy;
      this.setState(session, {
        status: NodesSessionStatus.Loading,
        columns: undefined,
        rowCount: 0,
        progress: null,
        error: null,
      });

      const { url, headers } = await session.buildRequest();
      if (session.disposed || session.epoch !== epoch) return;

      const request: OpenRequest = {
        populationKey: session.populationKey,
        fileKey: session.key,
        url,
        headers,
      };
      const result = await proxy.open(
        request,
        Comlink.proxy((next: DownloadProgress) => {
          if (session.disposed || session.epoch !== epoch) return;
          this.setState(session, { progress: next });
        }),
        Comlink.proxy(() => session.buildRequest())
      );
      if (session.disposed || session.epoch !== epoch) return;

      this.setState(session, {
        status: NodesSessionStatus.Ready,
        columns: result.columns,
        rowCount: result.rowCount,
        progress: null,
        error: null,
      });
    } catch (e) {
      if (session.disposed || session.epoch !== epoch) return;
      this.fail(session, e);
    }
  }

  private fail(session: Session, reason: unknown): void {
    const error = reason instanceof Error ? reason : new Error(String(reason));
    session.epoch += 1;
    this.teardownWorker(session, error);
    this.setState(session, {
      status: NodesSessionStatus.Error,
      columns: undefined,
      rowCount: 0,
      progress: null,
      error,
    });
  }

  private dispose(session: Session): void {
    if (session.refCount > 0) return; // re-acquired during the grace window
    session.disposed = true;
    session.epoch += 1;
    session.disposeTimer = null;
    this.teardownWorker(session);
    session.listeners.clear();
    this.sessions.delete(session.key);
  }

  private teardownWorker(session: Session, reason: Error = new NodesClosedError()): void {
    const { proxy, worker } = session;
    session.proxy = null;
    session.worker = null;
    for (const end of session.callEnders) end(reason);
    session.callEnders.clear();
    // terminating the worker frees the whole WASM heap and what was read of the
    // file; a release of the comlink proxy first avoids dangling message ports.
    if (proxy) {
      try {
        proxy[Comlink.releaseProxy]();
      } catch {
        /* ignore */
      }
    }
    if (worker) {
      try {
        worker.terminate();
      } catch {
        /* ignore */
      }
    }
  }
}

export const nodesWorkerRegistry = new NodesWorkerRegistry();

if (config.DEPLOYMENT_ENV !== 'production') {
  (globalThis as typeof globalThis & { __nodesWorker?: NodesWorkerRegistry }).__nodesWorker =
    nodesWorkerRegistry;
}
