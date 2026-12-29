/**
 * @file Reads the cells of a circuit (we call them nodes) from its file.
 *
 * A circuit can have millions of cells, and its file can be hundreds of MB. A small file is
 * downloaded whole. From a big one we take only the parts we need: first some cells for the 3D
 * view, then the rows of the table you look at.
 *
 * If a big file cannot be read in parts from the start, we download it whole.
 *
 * It runs in a web worker, beside the page, so the page does not freeze.
 *
 * @example
 * const reader = await NodesReader.open(asked, { request, waiting: new Set() });
 * await reader.positions((cells) => draw(cells)); // called again when more cells are in
 * await reader.close();
 */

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
  inParts?: boolean;
};

type TRemote = { file: RemoteFile; columns: RemoteColumns; staged: StagedPositions | null };

type TReads = { whole?: readonly string[]; page?: readonly string[]; rows?: TRowRange };

const IN_PARTS_ABOVE_BYTES = 16 * 1024 * 1024;
const CSV_ROWS_AT_ONCE = 250_000;

/**
 * The nodes file of a circuit, open in the nodes worker.
 *
 * A file above `IN_PARTS_ABOVE_BYTES` is read in parts: each call loads the columns or the rows it
 * needs, then reads them with the same `NodesSession` as a file that was downloaded whole.
 */
export class NodesReader {
  /** Reads the columns, rows and filters. Go through `read`, which loads their bytes first. */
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

  /**
   * Opens the file, and gives the first positions to the views that wait for them before it opens
   * the table's columns. When a read in parts fails before any position was given, it tries again,
   * in the end with the file downloaded whole.
   *
   * @param options.request - gives a new download link when the current one has ended
   * @param options.waiting - the views that asked for positions before the file was open
   * @param options.inParts - false to download the file whole
   * @throws when the file cannot be read, or a part fails after some positions were given
   */
  static async open(asked: OpenRequest, options: TOpenOptions): Promise<NodesReader> {
    const { inParts = true } = options;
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
      return NodesReader.open(asked, { ...options, inParts: remote.restored });
    }
  }

  /**
   * Loads the columns a read needs, then runs it.
   *
   * @param reads - `whole`: the columns needed for every row, as for a sort. `page`: the columns
   * needed for `rows` only
   * @param run - the read itself, with all it needs in memory. When the place of a column in the
   * file is not known, h5wasm fetches it during `run`
   */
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

  /** The table as CSV, part by part. It loads `CSV_ROWS_AT_ONCE` rows of the file at a time. */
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

  /**
   * Gives the positions of the cells: in steps for a file read in parts, each step with all the
   * cells so far, else once. It gives nothing for a population without positions.
   */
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

  /** Closes the file, stops its downloads and removes it from h5wasm's file system. */
  async close(): Promise<void> {
    this.remote?.staged?.close();
    this.session.close();
    this.remote?.file.close();
    await unlinkFromFS(this.session.filename);
  }
}
