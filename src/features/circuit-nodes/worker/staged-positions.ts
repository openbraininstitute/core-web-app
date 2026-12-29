/**
 * @file Loads the positions of the cells in steps, so the 3D view shows something early.
 *
 * The first step has about 100,000 cells. Then comes a quarter of all the cells, then half, then
 * the rest. A small circuit needs fewer steps.
 *
 * The first cells come from 8 places in the file. Cells are often sorted by region, so without this
 * you would see one corner of the brain first.
 *
 * @example
 * positionSteps(4_000_000).length; // 4 steps
 * positionSteps(1_000).length; // 1 step: they all come at once
 */

import { Dataset, File } from 'h5wasm';

import { ColumnKindDict, POSITION_COLUMNS } from '@/features/circuit-nodes/types';
import {
  classifyDtype,
  columnsGroup,
  ensureNumericArray,
} from '@/features/circuit-nodes/worker/nodes-h5';

import type { NodeGeometry, TRowRange } from '@/features/circuit-nodes/types';
import type { RemoteColumns } from '@/features/circuit-nodes/worker/remote-columns';
import type { RemoteFile, TByteRange } from '@/utils/h5/remote-file';

const BANDS = 8;
const FIRST_BAND_CELLS = 12_288;
const LATER_SHARES = [1 / 4, 1 / 2, 1];
const LEAST_GROWTH = 2;
const SOON_BYTES = 8 * 1024 * 1024;

/**
 * The rows that each step of a staged read adds. A step takes rows from `BANDS` places spread over
 * the file: a file is often sorted by region or type, and its first rows alone would show one
 * corner.
 *
 * @param count - the number of cells
 * @returns the row ranges of each step: together they hold every row once
 */
export function positionSteps(count: number): TRowRange[][] {
  const band = count / BANDS;
  const reaches = [FIRST_BAND_CELLS];
  for (const share of LATER_SHARES) {
    const reach = share * band;
    if (reach >= LEAST_GROWTH * reaches[reaches.length - 1]) reaches.push(reach);
  }
  reaches[reaches.length - 1] = Math.max(band, reaches[reaches.length - 1]);
  return reaches.map((reach, step) => {
    const from = step === 0 ? 0 : reaches[step - 1];
    return Array.from({ length: BANDS }, (_, i) => ({
      start: Math.min(Math.floor(i * band + from), Math.floor((i + 1) * band)),
      end: Math.min(Math.floor(i * band + reach), Math.floor((i + 1) * band)),
    })).filter(({ start, end }) => end > start);
  });
}

/**
 * The x, y and z of a circuit's cells, loaded in steps so that a 3D view shows the first cells
 * early.
 */
export class StagedPositions {
  /** How many steps there are. After the last one every cell has its position. */
  readonly steps: number;
  private readonly count: number;
  private readonly source: File;
  private readonly file: RemoteFile;
  private readonly columns: readonly Dataset[];
  private readonly rows: readonly TRowRange[][];
  private readonly ranges: readonly TByteRange[][];
  private readonly loads: (Promise<void> | undefined)[] = [];
  private positions: Float32Array<ArrayBuffer> | null = null;
  private read = 0;
  private placed = 0;

  private constructor(
    source: File,
    file: RemoteFile,
    columns: readonly Dataset[],
    rows: readonly TRowRange[][],
    ranges: readonly TByteRange[][]
  ) {
    this.count = Number(columns[0].shape?.[0]);
    this.source = source;
    this.file = file;
    this.columns = columns;
    this.rows = rows;
    this.ranges = ranges;
    this.steps = rows.length;
  }

  /**
   * Finds the position columns in the file.
   *
   * @returns null when there are no three columns of numbers, or their place in the file is not
   * known
   */
  static open(
    filename: string,
    populationKey: string,
    file: RemoteFile,
    places: RemoteColumns
  ): StagedPositions | null {
    const source = new File(filename, 'r');
    const group = columnsGroup(source, populationKey);
    const columns = POSITION_COLUMNS.map((name) => group.get(name)).filter(
      (column) =>
        column instanceof Dataset && classifyDtype(String(column.dtype)) === ColumnKindDict.Numeric
    ) as Dataset[];
    const count = Number(columns[0]?.shape?.[0] ?? 0);
    const rows = positionSteps(count);
    const ranges = rows.map((step) =>
      step.flatMap((band) => columns.map((column) => places.rangeOf(column, band)))
    );
    const known =
      columns.length === POSITION_COLUMNS.length &&
      columns.every(({ shape }) => Number(shape?.[0]) === count) &&
      ranges.every((step) => step.every((range) => range !== null));
    if (known) {
      return new StagedPositions(source, file, columns, rows, ranges as TByteRange[][]);
    }
    source.close();
    return null;
  }

  /** How many steps are already in memory, counted from the first. */
  get here(): number {
    let steps = 0;
    while (steps < this.steps && this.ranges[steps].every((range) => this.file.has(range))) {
      steps += 1;
    }
    return steps;
  }

  /** How many steps come in with about `SOON_BYTES` of download, and at least one. */
  get soon(): number {
    let lacking = 0;
    const later = this.ranges.findIndex((step) => {
      lacking += this.file.lacks(step);
      return lacking > SOON_BYTES;
    });
    return later < 0 ? this.steps : Math.max(1, later);
  }

  /** Starts to download the first `steps` steps, without waiting for them. */
  start(steps: number): void {
    for (let step = 0; step < steps; step++) {
      if (this.loads[step]) continue;
      const load = this.file.load(this.ranges[step]);
      load.catch(() => {});
      this.loads[step] = load;
    }
  }

  /** Waits until the first `steps` steps are in memory. Starts the ones that were not started. */
  async load(steps: number): Promise<void> {
    this.start(steps);
    await Promise.all(this.loads.slice(0, steps));
  }

  /**
   * The positions known after the first `steps` steps, which must be in memory. A cell that is not
   * in yet has NaN for its position, and `missing` counts those cells. The first call makes the
   * array of all the positions, so a circuit whose table alone is read never has one.
   */
  upTo(steps: number): NodeGeometry {
    this.positions ??= new Float32Array(this.count * this.columns.length).fill(Number.NaN);
    const positions = this.positions;
    this.file.checked(() => {
      while (this.read < steps) this.readStep(positions, this.rows[this.read]);
    });
    return {
      count: this.count,
      positions: positions.slice(),
      orientations: null,
      morphologies: null,
      missing: this.count - this.placed,
    };
  }

  /** Closes the file it opened to read the positions. */
  close(): void {
    this.source.close();
  }

  private readStep(positions: Float32Array, bands: readonly TRowRange[]): void {
    const stride = this.columns.length;
    for (const { start, end } of bands) {
      for (const [axis, column] of this.columns.entries()) {
        const values = ensureNumericArray(column.slice([[start, end]]));
        for (let i = 0; i < values.length; i++) {
          positions[(start + i) * stride + axis] = Number(values[i]);
        }
      }
      this.placed += end - start;
    }
    this.read += 1;
  }
}
