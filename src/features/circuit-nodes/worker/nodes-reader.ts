import { hasPositions } from '@/features/circuit-nodes/population-utils';
import { NodesSession, type TCsvPart } from '@/features/circuit-nodes/worker/nodes-h5';
import { RemoteColumns } from '@/features/circuit-nodes/worker/remote-columns';
import { StagedPositions } from '@/features/circuit-nodes/worker/staged-positions';
import { CIRCUIT_H5_CACHE } from '@/utils/h5/caches';
import { RemoteReadError } from '@/utils/h5/download';
import { openInFS, unlinkFromFS } from '@/utils/h5/fs';

import type {
  CsvRequest,
  OpenRequest,
  TDownloadRequestBuilder,
  TPositionsHandler,
  TProgressHandler,
  TRowRange,
} from '@/features/circuit-nodes/types';
import type { RemoteFile } from '@/utils/h5/remote-file';

type TOpenOptions = {
  onProgress?: TProgressHandler;
  request: TDownloadRequestBuilder;
  waiting: ReadonlySet<TPositionsHandler>;
};

type TRemote = { file: RemoteFile; columns: RemoteColumns; staged: StagedPositions | null };

type TReads = { whole?: readonly string[]; page?: readonly string[]; rows?: TRowRange };

const IN_PARTS_ABOVE_BYTES = 16 * 1024 * 1024;
const CSV_ROWS_AT_ONCE = 250_000;

export class NodesReader {
  readonly session: NodesSession;
  private readonly remote: TRemote | null;
  private readonly given: ReadonlyMap<TPositionsHandler, number>;

  private constructor(
    session: NodesSession,
    remote: TRemote | null = null,
    given: ReadonlyMap<TPositionsHandler, number> = new Map()
  ) {
    this.session = session;
    this.remote = remote;
    this.given = given;
  }

  static async open(
    asked: OpenRequest,
    options: TOpenOptions,
    inParts = true
  ): Promise<NodesReader> {
    const { filename, remote } = await openInFS({
      url: asked.url,
      headers: asked.headers,
      fileKey: asked.fileKey,
      cache: CIRCUIT_H5_CACHE,
      onProgress: options.onProgress,
      inParts: inParts
        ? {
            aboveBytes: IN_PARTS_ABOVE_BYTES,
            reader: asked.populationKey,
            request: options.request,
          }
        : undefined,
    });
    if (!remote) return new NodesReader(new NodesSession(filename, asked.populationKey));

    const given = new Map<TPositionsHandler, number>();
    let staged: StagedPositions | null = null;
    try {
      const columns = new RemoteColumns(remote);
      staged = await remote.alone(() =>
        StagedPositions.open(filename, asked.populationKey, remote, columns)
      );
      if (staged && options.waiting.size > 0) {
        const { soon } = staged;
        staged.start(soon);
        for (let steps = Math.max(1, staged.here); steps <= soon; steps++) {
          await staged.load(steps);
          for (const onPart of options.waiting) {
            onPart(staged.upTo(steps));
            given.set(onPart, steps);
          }
        }
      }
      const session = await remote.alone(() => new NodesSession(filename, asked.populationKey));
      return new NodesReader(session, { file: remote, columns, staged }, given);
    } catch (error) {
      staged?.close();
      remote.close();
      await unlinkFromFS(filename);
      if (remote.restored) await remote.forget();
      const again = remote.restored || error instanceof RemoteReadError;
      if (!again || given.size > 0) throw error;
      return NodesReader.open(asked, options, remote.restored);
    }
  }

  async read<T>(
    { whole = [], page = [], rows }: TReads,
    run: (session: NodesSession) => T,
    onProgress?: TProgressHandler
  ): Promise<T> {
    const { session, remote } = this;
    if (!remote) return run(session);
    const { file, columns } = remote;
    const placed = await Promise.all([
      columns.load(session.sourcesOf(whole), { onProgress }),
      columns.load(session.sourcesOf(page), { rows, onProgress }),
    ]);
    const readsWhole = whole.length > 0;
    const isPlaced = placed.every(Boolean);
    if (!isPlaced) await file.linked();
    const value = isPlaced
      ? file.checked(() => run(session))
      : await file.alone(() => run(session), { inBulk: readsWhole });
    if (readsWhole) file.save();
    return value;
  }

  async *csvParts(request: CsvRequest): AsyncGenerator<TCsvPart> {
    const { whole, page } = this.session.readsOf(request);
    const parts = this.session.csvParts(request);
    let start = 0;
    for (;;) {
      const end = (Math.floor(start / CSV_ROWS_AT_ONCE) + 1) * CSV_ROWS_AT_ONCE;
      const next = await this.read({ whole, page, rows: { start, end } }, () => parts.next());
      if (next.done) return;
      start = next.value.done;
      yield next.value;
    }
  }

  async positions(onPart: TPositionsHandler): Promise<void> {
    if (!hasPositions(this.session.columns)) return;
    const { remote, session } = this;
    if (!remote?.staged) {
      onPart(await this.read({ whole: session.geometryColumns() }, () => session.getGeometry()));
      return;
    }
    const { staged, file } = remote;
    try {
      staged.start(staged.steps);
      const given = this.given.get(onPart) ?? 0;
      for (let steps = Math.max(given + 1, staged.here); steps <= staged.steps; steps++) {
        await staged.load(steps);
        onPart(staged.upTo(steps));
      }
    } finally {
      await file.save();
    }
  }

  async close(): Promise<void> {
    this.remote?.staged?.close();
    this.session.close();
    this.remote?.file.close();
    await unlinkFromFS(this.session.filename);
  }
}
