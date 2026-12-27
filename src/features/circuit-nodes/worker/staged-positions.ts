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

export class StagedPositions {
  readonly steps: number;
  private readonly count: number;
  private readonly source: File;
  private readonly file: RemoteFile;
  private readonly columns: readonly Dataset[];
  private readonly rows: readonly TRowRange[][];
  private readonly ranges: readonly TByteRange[][];
  private readonly loads: (Promise<void> | undefined)[] = [];
  private readonly positions: Float32Array<ArrayBuffer>;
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
    this.positions = new Float32Array(this.count * columns.length).fill(Number.NaN);
  }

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

  get here(): number {
    let steps = 0;
    while (steps < this.steps && this.ranges[steps].every((range) => this.file.has(range))) {
      steps += 1;
    }
    return steps;
  }

  get soon(): number {
    let lacking = 0;
    const later = this.ranges.findIndex((step) => {
      lacking += this.file.lacks(step);
      return lacking > SOON_BYTES;
    });
    return later < 0 ? this.steps : Math.max(1, later);
  }

  start(steps: number): void {
    for (let step = 0; step < steps; step++) {
      if (this.loads[step]) continue;
      const load = this.file.load(this.ranges[step]);
      load.catch(() => {});
      this.loads[step] = load;
    }
  }

  async load(steps: number): Promise<void> {
    this.start(steps);
    await Promise.all(this.loads.slice(0, steps));
  }

  upTo(steps: number): NodeGeometry {
    this.file.checked(() => {
      while (this.read < steps) this.readStep(this.rows[this.read]);
    });
    return {
      count: this.count,
      positions: this.positions.slice(),
      orientations: null,
      morphologies: null,
      missing: this.count - this.placed,
    };
  }

  close(): void {
    this.source.close();
  }

  private readStep(bands: readonly TRowRange[]): void {
    const stride = this.columns.length;
    for (const { start, end } of bands) {
      for (const [axis, column] of this.columns.entries()) {
        const values = ensureNumericArray(column.slice([[start, end]]));
        for (let i = 0; i < values.length; i++) {
          this.positions[(start + i) * stride + axis] = Number(values[i]);
        }
      }
      this.placed += end - start;
    }
    this.read += 1;
  }
}
