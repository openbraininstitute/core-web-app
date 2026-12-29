/**
 * @file Finds one column inside a big file, and downloads only that.
 *
 * Think of a big book: you do not read all of it, you look up the page you need. Here we look up
 * where the column starts and ends, and get those bytes.
 *
 * A column of texts takes one more step. The file keeps the texts in another place, and the column
 * only says where they are.
 *
 * @example
 * const columns = new RemoteColumns(file);
 * const isReady = await columns.load(session.sourcesOf(['x', 'y', 'z']));
 * // false: we could not find all of them, so h5wasm downloads the missing ones as it reads
 */

import type { Dataset } from 'h5wasm';
import type { TColumnSource, TProgressHandler, TRowRange } from '@/features/circuit-nodes/types';
import type { RemoteFile, TByteRange } from '@/utils/h5/remote-file';

const STRING_REFERENCE_BYTES = 16;
const LIKELY_HEAP_BYTES = 128 * 1024;
const HEAP_HEADER_BYTES = 16;
const HEAP_SIZE_AT = 8;
const HEAP_SIGNATURE = 0x47434f4c;
const LEAST_READ_BYTES = 64 * 1024;
const LEAST_PLACED_BYTES = 4 * 1024;

/**
 * Where the texts of a text column are. HDF5 keeps them apart from the column, in blocks called
 * heaps, and the column only holds references to them.
 *
 * @param references - the bytes of the column
 * @returns the start of each heap in the file, in order and without repeats
 */
export function heapsOf(references: Uint8Array): number[] {
  const view = new DataView(references.buffer, references.byteOffset, references.byteLength);
  const heaps = new Set<number>();
  for (let at = 0; at < references.byteLength; at += STRING_REFERENCE_BYTES) {
    if (view.getUint32(at, true) > 0) heaps.add(Number(view.getBigUint64(at + 4, true)));
  }
  return [...heaps].sort((a, b) => a - b);
}

function rowsOf(dataset: Dataset): TRowRange {
  return { start: 0, end: Number(dataset.shape?.[0] ?? 0) };
}

function itemBytesOf(dataset: Dataset): number {
  const { size, vlen } = dataset.metadata;
  return vlen ? STRING_REFERENCE_BYTES : size;
}

/** Loads columns of a `RemoteFile`: it finds the bytes that hold them and asks for no others. */
export class RemoteColumns {
  private readonly file: RemoteFile;
  private readonly places = new Map<string, number | null>();

  constructor(file: RemoteFile) {
    this.file = file;
  }

  /**
   * The bytes that hold these rows of a column.
   *
   * @returns null when their place is not known: the column is compressed, cut in chunks or very
   * small
   */
  rangeOf(dataset: Dataset, { start, end }: TRowRange): TByteRange | null {
    const place = this.placeOf(dataset);
    if (place === null) return null;
    const itemBytes = itemBytesOf(dataset);
    const from = place + start * itemBytes;
    return {
      start: from,
      end: Math.min(
        place + rowsOf(dataset).end * itemBytes,
        Math.max(place + end * itemBytes, from + LEAST_READ_BYTES)
      ),
    };
  }

  /**
   * Loads columns, and for a text column also its texts.
   *
   * @param sources - the columns, each with the list of its values when it has one
   * @param options.rows - the rows to load, all when it is left out. A list of values is always
   * loaded whole
   * @returns false when some place is not known, so that h5wasm has to fetch those bytes as it
   * reads
   */
  async load(
    sources: readonly TColumnSource[],
    { rows, onProgress }: { rows?: TRowRange; onProgress?: TProgressHandler } = {}
  ): Promise<boolean> {
    const progress = { received: 0, total: 0 };
    const load = async (ranges: readonly TByteRange[]) => {
      progress.total += this.file.lacks(ranges);
      await this.file.load(ranges, {
        first: true,
        onBytes: (bytes) => {
          progress.received += bytes;
          onProgress?.({ ...progress });
        },
      });
    };

    const read = sources.flatMap(({ column, list }) => [
      ...(column ? [{ dataset: column, range: this.rangeOf(column, rows ?? rowsOf(column)) }] : []),
      ...(list ? [{ dataset: list, range: this.rangeOf(list, rowsOf(list)) }] : []),
    ]);
    const placed = read.flatMap(({ dataset, range }) => (range ? [{ dataset, range }] : []));
    await load(placed.map(({ range }) => range));

    const heaps = placed.flatMap(({ dataset, range }) =>
      dataset.metadata.vlen ? heapsOf(this.file.bytes(range)) : []
    );
    await load(
      heaps.map((start, i) => ({
        start,
        end: Math.min(start + LIKELY_HEAP_BYTES, heaps[i + 1] ?? this.file.size),
      }))
    );
    const whole = heaps.flatMap((start) => this.heapAt(start) ?? []);
    await load(whole);
    return placed.length === read.length && whole.length === heaps.length;
  }

  private heapAt(start: number): TByteRange | null {
    const header = this.file.bytes({ start, end: start + HEAP_HEADER_BYTES });
    const view = new DataView(header.buffer);
    return view.getUint32(0) === HEAP_SIGNATURE
      ? { start, end: start + Number(view.getBigUint64(HEAP_SIZE_AT, true)) }
      : null;
  }

  private placeOf(dataset: Dataset): number | null {
    const known = this.places.get(dataset.path);
    if (known !== undefined) return known;
    const { chunks, shape } = dataset.metadata;
    const bytes = rowsOf(dataset).end * itemBytesOf(dataset);
    const inOnePiece = chunks === null && shape?.length === 1 && bytes >= LEAST_PLACED_BYTES;
    const place = inOnePiece
      ? this.file.placeOf(Math.min(bytes, LEAST_READ_BYTES), () => dataset.slice([[0, 1]]))
      : null;
    this.places.set(dataset.path, place);
    return place;
  }
}
