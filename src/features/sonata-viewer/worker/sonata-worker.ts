import { expose, transfer } from 'comlink';
import { Dataset, File, Group, ready } from 'h5wasm';

import { lttbDownsample } from '@/utils/lttb';

import { resolveTraces } from './column-mapping';

import type {
  CellFrames,
  CellValueStatistics,
  DownsampleRequest,
  NodeTraceData,
  PopulationMetadata,
  SonataReportMetadata,
  TimeConfig,
  TraceFrames,
  TraceValueStatistics,
} from '../types';

const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100 MB
/** Values a read of the data matrix takes at most, rows at a time: about 16 MB. */
const ROW_BLOCK_VALUES = 4_000_000;
/** Values the frames handed to a scene come to at most, so a large report plays fewer of them: about 80 MB. */
const MAX_FRAME_VALUES = 20_000_000;

class SonataWorkerImpl {
  private file: File | null = null;
  private filename: string | null = null;
  private populationDataCache = new Map<string, Float32Array>();
  private shapes = new Map<string, { numTimesteps: number; numColumns: number }>();
  private timeAxisCache = new Map<string, Float64Array>();
  private metadata: SonataReportMetadata | null = null;

  async loadFile(buffer: ArrayBuffer): Promise<SonataReportMetadata> {
    if (buffer.byteLength > MAX_FILE_SIZE) {
      throw new Error(
        `File size (${Math.round(buffer.byteLength / 1024 / 1024)}MB) exceeds the 100MB limit.`
      );
    }

    const { FS } = await ready;
    const filename = `sonata_${Date.now()}.h5`;

    try {
      FS.writeFile(filename, new Uint8Array(buffer));
    } catch (error) {
      throw new Error(`Failed to load HDF5 file: ${error}`);
    }

    const file = new File(filename, 'r');
    this.file = file;
    this.filename = filename;

    const reportGroup = file.get('report');
    if (!(reportGroup instanceof Group)) {
      this.destroy();
      throw new Error('Invalid SONATA report file: /report group not found.');
    }

    const populations: PopulationMetadata[] = [];

    for (const popName of reportGroup.keys()) {
      const popGroup = reportGroup.get(popName);
      if (!(popGroup instanceof Group)) continue;

      const mappingGroup = popGroup.get('mapping');
      if (!(mappingGroup instanceof Group)) continue;

      const dataDataset = popGroup.get('data');
      if (!(dataDataset instanceof Dataset)) continue;

      const nodeIdsDataset = mappingGroup.get('node_ids');
      const indexPointersDataset = mappingGroup.get('index_pointers');
      const timeDataset = mappingGroup.get('time');

      if (
        !(nodeIdsDataset instanceof Dataset) ||
        !(indexPointersDataset instanceof Dataset) ||
        !(timeDataset instanceof Dataset)
      ) {
        continue;
      }

      const nodeIds = Array.from(nodeIdsDataset.to_array() as number[]);
      const indexPointers = Array.from(indexPointersDataset.to_array() as number[]);
      const timeValues = Array.from(timeDataset.to_array() as number[]);

      if (nodeIds.length === 0) continue;

      let dataUnits = 'mV';
      try {
        const rawUnits = dataDataset.attrs.units;
        if (rawUnits) dataUnits = String(rawUnits.value ?? rawUnits);
      } catch {
        // Default to mV
      }

      let timeUnits = 'ms';
      try {
        const rawTimeUnits = timeDataset.attrs.units;
        if (rawTimeUnits) timeUnits = String(rawTimeUnits.value ?? rawTimeUnits);
      } catch {
        // Default to ms
      }

      if (timeValues.length < 3) continue;

      const timeConfig: TimeConfig = {
        startTime: timeValues[0],
        endTime: timeValues[1],
        timeStep: timeValues[2],
        units: timeUnits,
      };

      const [numTimesteps, numColumns] = dataDataset.shape ?? [];
      if (!numTimesteps || !numColumns) continue;

      const elementIdsDataset = mappingGroup.get('element_ids');
      const elementIds =
        elementIdsDataset instanceof Dataset
          ? Array.from(elementIdsDataset.to_array() as number[])
          : null;

      const traces = resolveTraces(nodeIds, indexPointers, elementIds, numColumns);
      if (!traces) continue;

      this.shapes.set(popName, { numTimesteps, numColumns });

      populations.push({
        name: popName,
        traces,
        nodeCount: new Set(traces.map((t) => t.nodeId)).size,
        timeConfig,
        dataUnits,
      });
    }

    if (populations.length === 0) {
      this.destroy();
      throw new Error('No valid populations found in the SONATA report file.');
    }

    this.metadata = { populations };
    return this.metadata;
  }

  private getDataset(populationName: string): Dataset {
    if (!this.file) throw new Error('No file loaded.');
    const dataset = this.file.get(`report/${populationName}/data`);
    if (!(dataset instanceof Dataset)) {
      throw new Error(`Dataset not found for population "${populationName}".`);
    }
    return dataset;
  }

  /** The whole data matrix, kept: the traces read one column at a time, which a slice of it makes slow. */
  private getPopulationData(populationName: string): Float32Array {
    const cached = this.populationDataCache.get(populationName);
    if (cached) return cached;

    const flat = asFloat32(this.getDataset(populationName).value);
    this.populationDataCache.set(populationName, flat);
    return flat;
  }

  /**
   * The data matrix's rows from `first` to `last`, every `stride`th, a block of
   * them at a time with `dataset.slice`, each handed to `visit` with the first
   * row in it: a pass over the rows that never holds the whole matrix.
   */
  private forEachRowBlock(
    populationName: string,
    first: number,
    last: number,
    stride: number,
    visit: (block: Float32Array, firstRow: number) => void
  ) {
    const shape = this.shapes.get(populationName);
    if (!shape || last < first) return;
    const dataset = this.getDataset(populationName);
    const rowsPerBlock = Math.max(1, Math.floor(ROW_BLOCK_VALUES / Math.max(1, shape.numColumns)));
    for (let start = first; start <= last; start += rowsPerBlock * stride) {
      const stop = Math.min(last + 1, start + rowsPerBlock * stride);
      visit(
        asFloat32(
          dataset.slice([
            [start, stop, stride],
            [0, shape.numColumns],
          ])
        ),
        start
      );
    }
  }

  async getNodeTrace(req: DownsampleRequest): Promise<NodeTraceData> {
    if (!this.metadata || !this.file) {
      throw new Error('No file loaded. Call loadFile first.');
    }

    const pop = this.metadata.populations.find((p) => p.name === req.populationName);
    const shape = this.shapes.get(req.populationName);
    if (!pop || !shape) throw new Error(`Population "${req.populationName}" not found.`);

    const { numTimesteps, numColumns } = shape;
    if (req.traceIndex < 0 || req.traceIndex >= numColumns) {
      throw new Error(`Trace ${req.traceIndex} is out of range in "${req.populationName}".`);
    }

    const { startTime, endTime, timeStep } = pop.timeConfig;
    const flatData = this.getPopulationData(req.populationName);

    const columnData = new Float32Array(numTimesteps);
    for (let t = 0; t < numTimesteps; t += 1) {
      columnData[t] = flatData[t * numColumns + req.traceIndex];
    }

    const timeData = this.getTimeAxis(req.populationName, pop.timeConfig, numTimesteps);

    let xSlice: ArrayLike<number> = timeData;
    let ySlice: ArrayLike<number> = columnData;
    if (req.zoomRange?.xStart !== undefined || req.zoomRange?.xEnd !== undefined) {
      const xStart = req.zoomRange.xStart ?? startTime;
      const xEnd = req.zoomRange.xEnd ?? endTime;
      const startIdx = Math.max(0, Math.floor((xStart - startTime) / timeStep));
      const endIdx = Math.max(
        startIdx,
        Math.min(numTimesteps, Math.ceil((xEnd - startTime) / timeStep) + 1)
      );
      xSlice = timeData.subarray(startIdx, endIdx);
      ySlice = columnData.subarray(startIdx, endIdx);
    }

    const downsampled = lttbDownsample(xSlice, ySlice, req.desiredPoints);

    return { x: downsampled.x, y: downsampled.y };
  }

  /**
   * The lowest and highest value any trace of a population takes: an axis every
   * choice of its cells fits on, so picking cells never rescales it.
   */
  async getValueRange(populationName: string): Promise<[number, number]> {
    if (!this.metadata || !this.file) {
      throw new Error('No file loaded. Call loadFile first.');
    }
    const shape = this.shapes.get(populationName);
    if (!shape) throw new Error(`Population "${populationName}" not found.`);
    let min = Number.POSITIVE_INFINITY;
    let max = Number.NEGATIVE_INFINITY;
    this.forEachRowBlock(populationName, 0, shape.numTimesteps - 1, 1, (block) => {
      for (let i = 0; i < block.length; i += 1) {
        const v = block[i];
        if (v < min) min = v;
        if (v > max) max = v;
      }
    });
    return min <= max ? [min, max] : [0, 1];
  }

  /**
   * Each recorded cell's values over the run, as frames: for a scene to play
   * them. Every so many rows of the matrix, read as such, and fewer frames the
   * more cells there are, so the frames stay within {@link MAX_FRAME_VALUES}.
   */
  async getCellFrames(populationName: string, maxFrames: number): Promise<CellFrames> {
    const pop = this.getLoadedPopulation(populationName);
    // A cell's first column: the soma, in a compartment report.
    const columnOf = new Map<number, number>();
    pop.traces.forEach((trace, column) => {
      if (!columnOf.has(trace.nodeId)) columnOf.set(trace.nodeId, column);
    });
    const nodeIds = Uint32Array.from(columnOf.keys());
    const { times, values } = this.columnFrames(pop, Array.from(columnOf.values()), maxFrames);
    return transfer({ nodeIds, times, values }, [nodeIds.buffer, times.buffer, values.buffer]);
  }

  /**
   * The values of the traces asked for over the run, as frames, as {@link getCellFrames}
   * gives each cell's first: a compartment report's compartments each, for a scene to play.
   */
  async getTraceFrames(
    populationName: string,
    maxFrames: number,
    traceIndices: number[]
  ): Promise<TraceFrames> {
    const pop = this.getLoadedPopulation(populationName);
    const { times, values } = this.columnFrames(pop, traceIndices, maxFrames);
    return transfer({ times, values }, [times.buffer, values.buffer]);
  }

  /** The `columns` of the data matrix, every so many rows, frame by frame, within the frames' budget. */
  private columnFrames(
    pop: PopulationMetadata,
    columns: number[],
    maxFrames: number
  ): { times: Float64Array; values: Float32Array } {
    const populationName = pop.name;
    // biome-ignore lint/style/noNonNullAssertion: the population was found loaded
    const { numTimesteps, numColumns } = this.shapes.get(populationName)!;
    const budget = Math.max(2, Math.floor(MAX_FRAME_VALUES / Math.max(1, columns.length)));
    const stride = Math.max(1, Math.ceil(numTimesteps / Math.max(1, Math.min(maxFrames, budget))));
    const frames = Math.ceil(numTimesteps / stride);
    const times = new Float64Array(frames);
    const values = new Float32Array(frames * columns.length);
    const { startTime, timeStep } = pop.timeConfig;
    this.forEachRowBlock(populationName, 0, numTimesteps - 1, stride, (block, firstRow) => {
      const rows = block.length / numColumns;
      for (let r = 0; r < rows; r += 1) {
        const f = (firstRow + r * stride) / stride;
        times[f] = startTime + f * stride * timeStep;
        for (let c = 0; c < columns.length; c += 1) {
          values[f * columns.length + c] = block[r * numColumns + columns[c]];
        }
      }
    });
    return { times, values };
  }

  /**
   * Each recorded cell's mean, standard deviation, lowest and highest value
   * over the run, or the window of it asked for, at the file's own resolution,
   * and with a threshold its upward crossings of it: for a voltage, its spikes.
   */
  async getCellStatistics(
    populationName: string,
    spikeThreshold: number | null,
    window: [number, number] | null = null
  ): Promise<CellValueStatistics> {
    const pop = this.getLoadedPopulation(populationName);
    // A cell's first column: the soma, in a compartment report.
    const columnOf = new Map<number, number>();
    pop.traces.forEach((trace, column) => {
      if (!columnOf.has(trace.nodeId)) columnOf.set(trace.nodeId, column);
    });
    const nodeIds = Uint32Array.from(columnOf.keys());
    const found = this.columnStatistics(pop, Array.from(columnOf.values()), spikeThreshold, window);
    const { mean, sd, min, max, spikes } = found;
    const buffers = [nodeIds.buffer, mean.buffer, sd.buffer, min.buffer, max.buffer];
    if (spikes) buffers.push(spikes.buffer);
    return transfer({ nodeIds, ...found }, buffers);
  }

  /**
   * Every column's statistics, as {@link getCellStatistics} works out a cell's
   * from its first: each compartment's, in a compartment report.
   */
  async getTraceStatistics(
    populationName: string,
    spikeThreshold: number | null,
    window: [number, number] | null = null
  ): Promise<TraceValueStatistics> {
    const pop = this.getLoadedPopulation(populationName);
    const found = this.columnStatistics(
      pop,
      pop.traces.map((_, column) => column),
      spikeThreshold,
      window
    );
    const { mean, sd, min, max, spikes } = found;
    const buffers = [mean.buffer, sd.buffer, min.buffer, max.buffer];
    if (spikes) buffers.push(spikes.buffer);
    return transfer(found, buffers);
  }

  private getLoadedPopulation(populationName: string): PopulationMetadata {
    if (!this.metadata || !this.file) {
      throw new Error('No file loaded. Call loadFile first.');
    }
    const pop = this.metadata.populations.find((p) => p.name === populationName);
    if (!pop || !this.shapes.has(populationName)) {
      throw new Error(`Population "${populationName}" not found.`);
    }
    return pop;
  }

  /** The statistics of the data matrix's `columns`, in their order, over the window. */
  private columnStatistics(
    pop: PopulationMetadata,
    columns: number[],
    spikeThreshold: number | null,
    window: [number, number] | null
  ): TraceValueStatistics {
    const populationName = pop.name;
    // biome-ignore lint/style/noNonNullAssertion: the population was found loaded
    const { numTimesteps, numColumns } = this.shapes.get(populationName)!;
    const count = columns.length;

    // The rows whose times fall in the window: every one without.
    const { startTime, timeStep } = pop.timeConfig;
    const first = window ? Math.max(0, Math.ceil((window[0] - startTime) / timeStep - 1e-9)) : 0;
    const last = window
      ? Math.min(numTimesteps - 1, Math.floor((window[1] - startTime) / timeStep + 1e-9))
      : numTimesteps - 1;
    const steps = Math.max(0, last - first + 1);
    const sum = new Float64Array(count);
    const squares = new Float64Array(count);
    const min = new Float64Array(count).fill(Number.POSITIVE_INFINITY);
    const max = new Float64Array(count).fill(Number.NEGATIVE_INFINITY);
    const spikes = spikeThreshold === null ? null : new Float64Array(count);
    const above = new Uint8Array(count);
    // A crossing on the window's first row counts against the row before it.
    if (spikeThreshold !== null && first > 0) {
      this.forEachRowBlock(populationName, first - 1, first - 1, 1, (block) => {
        for (let c = 0; c < count; c += 1) above[c] = block[columns[c]] >= spikeThreshold ? 1 : 0;
      });
    }
    // Row by row, the order the matrix is stored in, a block of rows at a time.
    this.forEachRowBlock(populationName, first, last, 1, (block, firstRow) => {
      const rows = block.length / numColumns;
      for (let r = 0; r < rows; r += 1) {
        const t = firstRow + r;
        const row = r * numColumns;
        for (let c = 0; c < count; c += 1) {
          const v = block[row + columns[c]];
          sum[c] += v;
          squares[c] += v * v;
          if (v < min[c]) min[c] = v;
          if (v > max[c]) max[c] = v;
          if (spikes && spikeThreshold !== null) {
            const now = v >= spikeThreshold ? 1 : 0;
            if (now && !above[c] && t > 0) spikes[c] += 1;
            above[c] = now;
          }
        }
      }
    });
    const mean = new Float64Array(count);
    const sd = new Float64Array(count);
    for (let c = 0; c < count; c += 1) {
      if (steps === 0) {
        mean[c] = sd[c] = min[c] = max[c] = Number.NaN;
        continue;
      }
      mean[c] = sum[c] / steps;
      sd[c] = Math.sqrt(Math.max(0, squares[c] / steps - mean[c] * mean[c]));
    }
    return { mean, sd, min, max, spikes };
  }

  /** Shared by every column of a population. */
  private getTimeAxis(name: string, time: TimeConfig, numTimesteps: number): Float64Array {
    const cached = this.timeAxisCache.get(name);
    if (cached) return cached;

    const axis = new Float64Array(numTimesteps);
    for (let t = 0; t < numTimesteps; t += 1) axis[t] = time.startTime + t * time.timeStep;

    this.timeAxisCache.set(name, axis);
    return axis;
  }

  destroy(): void {
    this.file?.close();
    this.file = null;
    this.populationDataCache.clear();
    this.shapes.clear();
    this.timeAxisCache.clear();
    this.metadata = null;

    const filename = this.filename;
    if (filename) {
      this.filename = null;
      ready.then(({ FS }) => {
        try {
          FS.unlink(filename);
        } catch {
          // Ignore cleanup errors
        }
      });
    }
  }
}

/** A slice or a dataset's value as 32-bit floats, copied only when they are not already. */
function asFloat32(raw: unknown): Float32Array {
  return raw instanceof Float32Array ? raw : Float32Array.from(raw as ArrayLike<number>);
}

const worker = new SonataWorkerImpl();
expose(worker);

export type { SonataWorkerImpl };
