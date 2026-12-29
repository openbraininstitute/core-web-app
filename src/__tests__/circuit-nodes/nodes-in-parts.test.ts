// @vitest-environment node
import { File as H5File, ready } from 'h5wasm';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { CIRCUIT_H5_CACHE } from '@/utils/h5/caches';

import { FakeCacheStorage } from '../utils/fake-caches';
import { FakeStorage } from '../utils/h5/fake-storage';

import type { FilterModel, NodeGeometry } from '@/features/circuit-nodes/types';
import type { NodesWorkerApi } from '@/features/circuit-nodes/worker/nodes.worker';

const exposed = vi.hoisted(() => ({ api: null as unknown }));

vi.mock('comlink', () => ({
  expose: (api: unknown) => {
    exposed.api = api;
  },
  transfer: (value: unknown) => value,
}));

const POPULATION = 'cortex';
const CELLS = 400_000;
const FILLER_VALUES = 2_000_000;
const MTYPES = ['L1_DAC', 'L23_PC', 'L4_SSC'];
const COMBOS = Array.from({ length: 3000 }, (_, i) => `combo_${(i * 7919) % 3000}`);
const KB = 1024;
const MB = 1024 * KB;

type TMade = { cells: number; positions?: boolean; chunked?: boolean; filler?: boolean };

let FS: Awaited<typeof ready>['FS'];
let large: Uint8Array;
let api: NodesWorkerApi;
let storage: FakeStorage;
let caches: FakeCacheStorage;

function nodesFile({
  cells,
  positions = true,
  chunked = false,
  filler = cells === CELLS,
}: TMade): Uint8Array {
  const name = 'made.h5';
  const file = new H5File(name, 'w');
  const base = `/nodes/${POPULATION}/0`;
  for (const group of ['nodes', `nodes/${POPULATION}`, base, `${base}/@library`]) {
    file.create_group(group);
  }
  const layout = chunked ? { chunks: [Math.ceil(cells / 7)] } : {};
  for (const [axis, column] of (positions ? ['x', 'y', 'z'] : ['depth']).entries()) {
    file.create_dataset({
      name: `${base}/${column}`,
      data: Float64Array.from({ length: cells }, (_, i) => (i % 1000) * 3 + axis),
      shape: [cells],
      ...layout,
    });
  }
  for (const [column, values] of Object.entries({ mtype: MTYPES, me_combo: COMBOS })) {
    file.create_dataset({
      name: `${base}/${column}`,
      data: Uint32Array.from({ length: cells }, (_, i) => (i * 31) % values.length),
      shape: [cells],
      ...layout,
    });
    file.create_dataset({ name: `${base}/@library/${column}`, data: [...values] });
  }
  if (filler) {
    file.create_dataset({ name: 'filler', data: new Float64Array(FILLER_VALUES) });
  }
  file.close();
  const bytes = FS.readFile(name).slice();
  FS.unlink(name);
  return bytes;
}

async function worker(): Promise<NodesWorkerApi> {
  vi.resetModules();
  await import('@/features/circuit-nodes/worker/nodes.worker');
  return exposed.api as NodesWorkerApi;
}

const open = () =>
  api.open(
    { populationKey: POPULATION, fileKey: 'nodes', ...storage.request },
    undefined,
    async () => storage.request
  );

function collect() {
  const parts: NodeGeometry[] = [];
  const done = api.getPositions((geometry) => {
    parts.push(geometry);
  });
  return { parts, done };
}

async function visit(): Promise<NodeGeometry[]> {
  const { parts, done } = collect();
  await open();
  await done;
  return parts;
}

async function comeBack(): Promise<void> {
  await api.close();
  api = await worker();
}

function placed({ positions }: NodeGeometry): number {
  let count = 0;
  for (let i = 0; i < positions.length; i += 3) if (!Number.isNaN(positions[i])) count += 1;
  return count;
}

function expectAll({ count, positions, missing }: NodeGeometry, cells = CELLS): void {
  expect(count).toBe(cells);
  expect(missing ?? 0).toBe(0);
  expect(positions).toHaveLength(3 * cells);
  for (const cell of [0, 1001, 98_304, 399_998, cells - 1].filter((at) => at < cells)) {
    const at = (cell % 1000) * 3;
    expect([...positions.subarray(3 * cell, 3 * cell + 3)]).toEqual([at, at + 1, at + 2]);
  }
}

async function countSaves(): Promise<() => number> {
  const { mock } = vi.spyOn(await caches.open(CIRCUIT_H5_CACHE.name), 'put');
  const isOfBlocks = (_: unknown, call: number) => String(mock.calls[call][0]).includes('blocks=');
  return () =>
    mock.settledResults.filter(isOfBlocks).filter(({ type }) => type === 'fulfilled').length;
}

const received = () =>
  [...storage.parts, ...storage.partsNow].reduce((sum, { start, end }) => sum + end - start, 0);

beforeAll(async () => {
  ({ FS } = await ready);
  large = nodesFile({ cells: CELLS });
});

beforeEach(async () => {
  caches = new FakeCacheStorage();
  vi.stubGlobal('caches', caches);
  storage = new FakeStorage(large);
  api = await worker();
});

afterEach(async () => {
  await api.close();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('the positions of a large circuit', () => {
  it('come in steps, the first cells before the table is ready', async () => {
    const { parts, done } = collect();
    const opened = open().then((result) => ({ result, given: parts.length }));
    await done;
    const { result, given } = await opened;

    expect(result.rowCount).toBe(CELLS);
    expect(given).toBe(2);
    expect(parts.map(placed)).toEqual([98_304, CELLS / 2, CELLS]);
    expect(parts.map(({ missing }) => missing)).toEqual(parts.map((part) => CELLS - placed(part)));
    expectAll(parts[2]);
  });

  it('are all in before the table is ready where they come to a few MB', async () => {
    const cells = CELLS / 2;
    storage = new FakeStorage(nodesFile({ cells, filler: true }));
    const { parts, done } = collect();
    await open();
    expect(parts.map(placed)).toEqual([98_304, cells]);
    await done;
    expect(parts).toHaveLength(2);
    expectAll(parts[1], cells);
    expect(storage.downloads).toBe(0);
  });

  it('take the columns of the positions and little more', async () => {
    await visit();
    expect(storage.downloads).toBe(0);
    expect(received()).toBeGreaterThan(3 * 8 * CELLS);
    expect(received()).toBeLessThan(3 * 8 * CELLS + 2 * MB);
  });

  it('come to a reader that asks once the file is open', async () => {
    await open();
    const { parts, done } = collect();
    await done;
    expectAll(parts[parts.length - 1]);
  });

  it('come whole where the file keeps them in chunks', async () => {
    storage = new FakeStorage(nodesFile({ cells: CELLS, chunked: true }));
    const parts = await visit();
    expect(parts).toHaveLength(1);
    expectAll(parts[0]);
    expect(storage.downloads).toBe(0);
  });

  it('are none where the population has no positions', async () => {
    storage = new FakeStorage(nodesFile({ cells: CELLS, positions: false }));
    expect(await visit()).toEqual([]);
  });
});

describe('a large circuit whose file cannot be read in parts', () => {
  it('is downloaded whole where the storage takes no ranges', async () => {
    storage.takesRanges = false;
    const parts = await visit();
    expect(parts).toHaveLength(1);
    expectAll(parts[0]);
    expect(storage.downloads).toBe(1);
  });

  it('is downloaded whole where a part fails before any cell is shown', async () => {
    storage.fail = () => 404;
    const parts = await visit();
    expect(parts).toHaveLength(1);
    expectAll(parts[0]);
    expect(storage.downloads).toBe(1);
  });

  it('keeps the first cells where a later part fails, and goes on from there on another try', async () => {
    const { parts, done } = collect();
    const failed = expect(done).rejects.toMatchObject({ name: 'RemoteReadError', status: 404 });
    storage.fail = ({ end, start }) => (end - start > 160 * KB ? 404 : null);
    await open().catch(() => {});
    await failed;
    expect(placed(parts[0])).toBe(98_304);
    expect(storage.downloads).toBe(0);

    await comeBack();
    storage.fail = () => null;
    const before = received();
    const again = await visit();
    expectAll(again[again.length - 1]);
    expect(received() - before).toBeLessThan(3 * 8 * CELLS - MB);
  });
});

describe('the next visit', () => {
  it('has every position at once with no request', async () => {
    await visit();
    const asked = storage.requests;
    await comeBack();
    const parts = await visit();
    expect(parts).toHaveLength(1);
    expectAll(parts[0]);
    expect(storage.requests).toBe(asked);
  });

  it('asks for a new link where it reads something new', async () => {
    await visit();
    await comeBack();
    await visit();
    storage.linksEnded = storage.links;
    const column = await api.getColumn('mtype');
    expect(column).toMatchObject({ kind: 'categorical', library: MTYPES });
    expect(storage.links).toBe(2);
  });

  it('begins again where what was saved is damaged', async () => {
    await visit();
    const [saved] = [...caches.bucket(CIRCUIT_H5_CACHE.name).entries.values()].sort(
      (a, b) => b.body.byteLength - a.body.byteLength
    );
    saved.body.fill(0xff, 2000, 300_000);
    await comeBack();
    const parts = await visit();
    expectAll(parts[parts.length - 1]);
  });

  it('asks for no more than a link where the file keeps its columns in chunks', async () => {
    storage = new FakeStorage(nodesFile({ cells: CELLS, chunked: true }));
    const saves = await countSaves();
    await visit();
    await vi.waitFor(() => expect(saves()).toBe(1));
    const asked = storage.requests;
    await comeBack();
    expectAll((await visit())[0]);
    expect(storage.links).toBe(2);
    expect(storage.requests).toBe(asked + 1);
  });

  it('reads a file that was saved whole', async () => {
    storage.takesRanges = false;
    await visit();
    storage.takesRanges = true;
    const asked = storage.requests;
    await comeBack();
    const parts = await visit();
    expect(parts).toHaveLength(1);
    expectAll(parts[0]);
    expect(storage.requests).toBe(asked);
  });
});

describe('a small circuit', () => {
  it('comes with the first answer', async () => {
    storage = new FakeStorage(nodesFile({ cells: 1000 }));
    const parts = await visit();
    expect(parts).toHaveLength(1);
    expectAll(parts[0], 1000);
    expect(storage.requests).toBe(1);
  });

  it('is downloaded whole, in two requests, and saved whole', async () => {
    storage = new FakeStorage(nodesFile({ cells: 60_000 }));
    const parts = await visit();
    expect(parts).toHaveLength(1);
    expectAll(parts[0], 60_000);
    expect(storage.requests).toBe(2);

    await comeBack();
    expectAll((await visit())[0], 60_000);
    expect(storage.requests).toBe(2);
  });

  it('is not kept where its download was cut, though the storage tells no length', async () => {
    storage = new FakeStorage(nodesFile({ cells: 60_000 }));
    storage.tellsLength = false;
    storage.cutAfter = 512 * KB;
    await expect(open()).rejects.toThrow('Asset download ended early');

    api = await worker();
    storage.cutAfter = Number.POSITIVE_INFINITY;
    expectAll((await visit())[0], 60_000);
  });
});

describe('a slow connection', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  });

  it('opens a circuit whose first answer takes over 30 seconds but keeps coming', async () => {
    storage.chunkEveryMs = 10_000;
    const visited = visit();
    await vi.advanceTimersByTimeAsync(20 * 60_000);
    const parts = await visited;
    expectAll(parts[parts.length - 1]);
    expect(storage.downloads).toBe(0);
  });

  it('gives up where nothing comes for 30 seconds', async () => {
    storage.chunkEveryMs = 30_001;
    const failed = expect(open()).rejects.toThrow('nothing arrived for 30 seconds');
    await vi.advanceTimersByTimeAsync(30_000);
    await failed;
  });
});

describe('the table and the colours of a large circuit', () => {
  const COLUMNS = ['node_id', 'x', 'mtype', 'me_combo'];
  const FILTER: FilterModel = {
    mtype: { filterType: 'set', values: ['L4_SSC', 'L1_DAC'] },
    x: { filterType: 'number', type: 'greaterThan', filter: '1500' },
  };
  const QUESTIONS: Record<string, (asked: NodesWorkerApi) => Promise<unknown>> = {
    'a page': (asked) => asked.getRows({ start: 300_000, end: 300_100, columns: COLUMNS }),
    'a sorted page': (asked) =>
      asked.getRows({
        start: 200,
        end: 300,
        columns: COLUMNS,
        sort: [
          { column: 'me_combo', direction: 'desc' },
          { column: 'x', direction: 'asc' },
        ],
      }),
    'a filtered page': (asked) =>
      asked.getRows({ start: 0, end: 100, columns: COLUMNS, filter: FILTER }),
    'the cells a filter keeps': (asked) => asked.getFilteredIndices(FILTER),
    'the row of a cell': (asked) =>
      asked.getRowIndex(4321, [{ column: 'mtype', direction: 'asc' }], {}),
    'the order of a sort': (asked) =>
      asked.getRowOrder([{ column: 'mtype', direction: 'desc' }], FILTER),
    'the properties a set of cells has in common': (asked) =>
      asked.neuronSetFilter(
        Uint32Array.from({ length: Math.ceil(CELLS / 3) }, (_, i) => 3 * i),
        { mtype: MTYPES }
      ),
    'a categorical column': (asked) => asked.getColumn('mtype'),
    'a column of many values': (asked) => asked.getColumn('me_combo'),
    'a numeric column': (asked) => asked.getColumn('y'),
    'the geometry': (asked) => asked.getGeometry(),
  };

  it.each(Object.keys(QUESTIONS))('gives %s as from the whole file', async (name) => {
    await open();
    const inParts = await QUESTIONS[name](api);
    expect(inParts).not.toBeNull();
    expect(storage.downloads).toBe(0);

    await comeBack();
    storage = new FakeStorage(large);
    storage.takesRanges = false;
    await open();
    expect(await QUESTIONS[name](api)).toEqual(inParts);
    expect(storage.downloads).toBe(1);
  });

  it('writes the same CSV as from the whole file', async () => {
    const csv = async () => {
      const lines: string[] = [];
      const decoder = new TextDecoder();
      await api.exportCsv({ filter: FILTER, columns: COLUMNS }, (part) => {
        lines.push(decoder.decode(part));
        return true;
      });
      return lines.join('');
    };
    await open();
    const inParts = await csv();
    expect(storage.downloads).toBe(0);

    await comeBack();
    storage.takesRanges = false;
    await open();
    expect(await csv()).toBe(inParts);
  });

  it('takes no memory for positions until they are asked for', async () => {
    const made: number[] = [];
    vi.stubGlobal(
      'Float32Array',
      class extends Float32Array {
        constructor(...args: unknown[]) {
          super(...(args as [number]));
          made.push(this.length);
        }
      }
    );
    await open();
    await api.getRows({ start: 0, end: 100, columns: COLUMNS });
    expect(made).not.toContain(3 * CELLS);

    const { parts, done } = collect();
    await done;
    expectAll(parts[parts.length - 1]);
    expect(made).toContain(3 * CELLS);
  });

  it('reads a page without the rest of its columns', async () => {
    await open();
    const before = received();
    await api.getRows({ start: 300_000, end: 300_100, columns: ['x', 'mtype'] });
    expect(received() - before).toBeLessThan(MB / 2);
  });

  it('keeps whole columns for the next visit, not the pages of the table', async () => {
    const saves = await countSaves();
    await visit();
    expect(saves()).toBe(1);
    for (let start = 0; start < CELLS; start += 20_000) {
      await api.getRows({ start, end: start + 100, columns: ['mtype', 'me_combo'] });
    }
    await api.getColumn('mtype');
    await vi.waitFor(() => expect(saves()).toBeGreaterThan(1));
    expect(saves()).toBe(2);
  });

  it('asks for a new link before it reads chunks with one that is five minutes old', async () => {
    storage = new FakeStorage(nodesFile({ cells: CELLS, chunked: true }));
    await visit();
    storage.linksEnded = storage.links;
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 5 * 60_000 + 1 });
    expect(await api.getColumn('mtype')).toMatchObject({ library: MTYPES });
    expect(storage.links).toBe(2);
  });

  it('leaves a long list of values out of the columns until it is asked for', async () => {
    const { columns } = await open();
    const libraries = new Map(columns.map(({ name, library }) => [name, library]));
    expect(libraries.get('mtype')).toEqual(MTYPES);
    expect(libraries.get('me_combo')).toBeUndefined();
    expect(await api.getColumn('me_combo')).toMatchObject({ library: COMBOS });
  });
});
