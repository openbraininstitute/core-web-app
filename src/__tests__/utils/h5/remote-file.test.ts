// @vitest-environment node
import { ready } from 'h5wasm';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { CIRCUIT_H5_CACHE } from '@/utils/h5/caches';
import { HDF5_SIGNATURE, RemoteReadError } from '@/utils/h5/download';
import { fetchRest, fetchStart, RemoteFile } from '@/utils/h5/remote-file';

import { FakeCacheStorage } from '../fake-caches';
import { ASSET_URL, FakeStorage } from './fake-storage';

const KB = 1024;
const MB = 1024 * KB;
const SIZE = 12 * MB + 1000;

let bytes: Uint8Array;
let storage: FakeStorage;
let caches: FakeCacheStorage;
let FS: NonNullable<Awaited<typeof ready>['FS']>;

const entry = () => RemoteFile.entryOf(CIRCUIT_H5_CACHE, ASSET_URL, 'reader');
const start = (inPartsAbove = MB) =>
  fetchStart(storage.request, inPartsAbove, new AbortController().signal);

async function begin(): Promise<RemoteFile> {
  const started = await start();
  if (!started) throw new Error('not started');
  return RemoteFile.begin(started, entry(), async () => storage.request);
}

function fileOf(size: number): Uint8Array {
  const made = new Uint8Array(size);
  for (let i = 0; i < size; i++) made[i] = (i * 31 + (i >> 13)) & 0xff;
  made.set(HDF5_SIGNATURE);
  made.set([0, 0, 0, 0, 0, 8, 8, 0], HDF5_SIGNATURE.length);
  new DataView(made.buffer).setBigUint64(40, BigInt(size), true);
  return made;
}

function readThrough(file: RemoteFile, start: number, length: number): Uint8Array {
  file.mount(FS, 'remote.h5');
  const stream = FS.open('/remote.h5', 'r');
  try {
    const target = new Uint8Array(length);
    const read = FS.read(stream, target, 0, length, start);
    return target.subarray(0, read);
  } finally {
    FS.close(stream);
    FS.unlink('/remote.h5');
  }
}

beforeAll(async () => {
  const lib = await ready;
  FS = lib.FS as NonNullable<typeof lib.FS>;
  bytes = fileOf(SIZE);
});

beforeEach(() => {
  caches = new FakeCacheStorage();
  vi.stubGlobal('caches', caches);
  storage = new FakeStorage(bytes);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('the first answer', () => {
  it('gives the start of the file, its size and the link', async () => {
    const file = await begin();
    expect(file.size).toBe(SIZE);
    expect(file.has({ start: 0, end: 256 * KB })).toBe(true);
    expect(file.bytes({ start: 5, end: 50 })).toEqual(bytes.slice(5, 50));
    expect(storage.requests).toBe(1);
    expect(storage.downloads).toBe(0);
  });

  it('has five more connections opened for the parts of a large file, none for a small one', async () => {
    expect(await start(SIZE)).toMatchObject({ size: SIZE });
    expect(storage.openings).toBe(0);
    expect(await start(SIZE - 1)).toMatchObject({ size: SIZE });
    expect(storage.openings).toBe(5);
  });

  it('is of no use where the file is not HDF5', async () => {
    storage = new FakeStorage(new Uint8Array(SIZE));
    expect(await start()).toBeNull();
  });

  it('is of no use where the storage takes no ranges', async () => {
    storage.takesRanges = false;
    expect(await start()).toBeNull();
  });

  it('is of no use where it is shorter than asked', async () => {
    storage = new FakeStorage(bytes.slice(0, 1000));
    expect(await start()).toBeNull();
  });
});

describe('the rest of a small file', () => {
  const whole = async () => {
    const started = await start(SIZE);
    const response = started && (await fetchRest(started, new AbortController().signal));
    if (!response) throw new Error('not read');
    return {
      declared: Number(response.headers.get('content-length')),
      body: new Uint8Array(await response.arrayBuffer()),
    };
  };

  it('has the length that the file gives, also where the storage tells none', async () => {
    storage.tellsLength = false;
    const { declared, body } = await whole();
    expect(declared).toBe(SIZE);
    expect(body).toEqual(bytes);
  });

  it('ends where the file says it ends', async () => {
    const longer = new Uint8Array(SIZE + 1000);
    longer.set(bytes);
    storage = new FakeStorage(longer);
    const { declared, body } = await whole();
    expect(declared).toBe(SIZE);
    expect(body).toEqual(bytes);
  });
});

describe('what is asked for', () => {
  it('asks once for ranges that are near each other', async () => {
    const file = await begin();
    await file.load([
      { start: 5 * MB + 40 * KB, end: 5 * MB + 41 * KB },
      { start: 5 * MB + 3, end: 5 * MB + 4 },
    ]);
    expect(storage.parts).toEqual([{ start: 5 * MB, end: 5 * MB + 64 * KB }]);
    expect(file.bytes({ start: 5 * MB + 3, end: 5 * MB + 41 * KB })).toEqual(
      bytes.slice(5 * MB + 3, 5 * MB + 41 * KB)
    );
  });

  it('asks twice for ranges that are far from each other', async () => {
    const file = await begin();
    await file.load([
      { start: 2 * MB, end: 2 * MB + 1 },
      { start: 8 * MB, end: 8 * MB + 1 },
    ]);
    expect(storage.parts.map(({ start }) => start)).toEqual([2 * MB, 8 * MB]);
  });

  it('asks for nothing past the end of the file', async () => {
    const file = await begin();
    await file.load([{ start: SIZE - 10, end: SIZE + 100 }]);
    expect(storage.parts).toHaveLength(1);
    expect(storage.parts[0].end).toBe(SIZE);
    expect(file.bytes({ start: SIZE - 10, end: SIZE })).toEqual(bytes.slice(SIZE - 10));
  });

  it('asks for nothing it has', async () => {
    const file = await begin();
    const range = { start: 2 * MB, end: 4 * MB };
    await file.load([range]);
    const asked = storage.requests;
    expect(file.lacks([range])).toBe(0);
    await file.load([range]);
    expect(storage.requests).toBe(asked);
  });

  it('takes a long range in parts of 1 MB, six at once, and tells what came in', async () => {
    const file = await begin();
    let open = () => {};
    storage.gate = new Promise((resolve) => {
      open = resolve;
    });
    const told = vi.fn();
    const range = { start: 2 * MB, end: 10 * MB };
    expect(file.lacks([range])).toBe(8 * MB);
    const loaded = file.load([range], { onBytes: told });
    await vi.waitFor(() => expect(storage.parts).toHaveLength(6));
    expect(told).not.toHaveBeenCalled();
    open();
    await loaded;
    expect(storage.parts).toHaveLength(8);
    expect(told.mock.calls.flat()).toEqual(Array.from({ length: 8 }, () => MB));
    expect(file.bytes(range)).toEqual(bytes.slice(range.start, range.end));
  });
});

describe('a link that has ended', () => {
  it('is replaced by one new link for all the parts', async () => {
    const file = await begin();
    storage.linksEnded = 1;
    await file.load([{ start: 2 * MB, end: 6 * MB }]);
    expect(storage.links).toBe(2);
    expect(file.bytes({ start: 2 * MB, end: 6 * MB })).toEqual(bytes.slice(2 * MB, 6 * MB));
  });

  it('is asked for only once a part', async () => {
    const file = await begin();
    storage.linksEnded = 100;
    await expect(file.load([{ start: 2 * MB, end: 2 * MB + 1 }])).rejects.toMatchObject({
      name: 'RemoteReadError',
      status: 403,
    });
    expect(storage.links).toBe(2);
  });

  it('lets go of the saved blocks of a file that is no longer the same', async () => {
    const file = await begin();
    await file.load([{ start: 2 * MB, end: 4 * MB }]);
    await file.save();
    expect(await RemoteFile.restore(entry(), async () => storage.request)).not.toBeNull();
    storage = new FakeStorage(fileOf(SIZE - 1));
    storage.linksEnded = 1;
    await expect(file.load([{ start: 6 * MB, end: 7 * MB }])).rejects.toBeInstanceOf(
      RemoteReadError
    );
    expect(await RemoteFile.restore(entry(), async () => storage.request)).toBeNull();
  });
});

describe('a part that fails', () => {
  it('is asked for again', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    const file = await begin();
    let failures = 1;
    storage.fail = () => (failures-- > 0 ? 503 : null);
    const loaded = file.load([{ start: 2 * MB, end: 2 * MB + 1 }]);
    await vi.advanceTimersByTimeAsync(600);
    await loaded;
    expect(storage.parts).toHaveLength(2);
    expect(storage.links).toBe(1);
  });

  it('is given up after three times', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    const file = await begin();
    storage.fail = () => 503;
    const loaded = file.load([{ start: 2 * MB, end: 2 * MB + 1 }]);
    const failed = expect(loaded).rejects.toMatchObject({ name: 'RemoteReadError', status: 503 });
    await vi.advanceTimersByTimeAsync(2000);
    await failed;
    expect(storage.parts).toHaveLength(3);
  });

  it('is not asked for again where the answer would be the same', async () => {
    const file = await begin();
    storage.fail = () => 404;
    await expect(file.load([{ start: 2 * MB, end: 2 * MB + 1 }])).rejects.toMatchObject({
      status: 404,
    });
    expect(storage.parts).toHaveLength(1);
  });
});

describe('a read of the HDF5 reader', () => {
  it('waits for what is missing, 64 KB at least', async () => {
    const file = await begin();
    const read = await file.alone(() => readThrough(file, 3 * MB + 100, 500));
    expect(read).toEqual(bytes.slice(3 * MB + 100, 3 * MB + 600));
    expect(storage.partsNow).toEqual([{ start: 3 * MB, end: 3 * MB + 64 * KB }]);
    readThrough(file, 3 * MB + 30 * KB, 1000);
    expect(storage.partsNow).toHaveLength(1);
  });

  it('takes 4 MB at once in bulk', async () => {
    const file = await begin();
    await file.alone(() => readThrough(file, 3 * MB, 500), { inBulk: true });
    expect(storage.partsNow).toEqual([{ start: 3 * MB, end: 7 * MB }]);
  });

  it('gets 30 seconds, and 30 for each MB of a long one', async () => {
    const file = await begin();
    await file.alone(() => readThrough(file, 10 * MB, 500));
    await file.alone(() => readThrough(file, 3 * MB, 500), { inBulk: true });
    expect(storage.limitsNow).toEqual([30_000, 120_000]);
  });

  it('ends at the end of the file', async () => {
    const file = await begin();
    const read = await file.alone(() => readThrough(file, SIZE - 10, 500));
    expect(read).toEqual(bytes.slice(SIZE - 10));
    expect(readThrough(file, SIZE, 10)).toHaveLength(0);
  });

  it('fails with the status of the storage', async () => {
    const file = await begin();
    storage.linksEnded = 1;
    await expect(file.alone(() => readThrough(file, 3 * MB, 10))).rejects.toMatchObject({
      name: 'RemoteReadError',
      status: 403,
    });
  });

  it('waits until no part is on its way', async () => {
    const file = await begin();
    let open = () => {};
    storage.gate = new Promise((resolve) => {
      open = resolve;
    });
    const loaded = file.load([{ start: 2 * MB, end: 10 * MB }]);
    await vi.waitFor(() => expect(storage.parts).toHaveLength(6));
    const read = vi.fn(() => storage.parts.length);
    const alone = file.alone(read);
    await Promise.resolve();
    expect(read).not.toHaveBeenCalled();
    open();
    expect(await alone).toBe(6);
    await loaded;
    expect(storage.parts).toHaveLength(8);
  });

  it('tells where a value is without fetching it', async () => {
    const file = await begin();
    const place = file.placeOf(3000, () => readThrough(file, 9 * MB + 8, 3000));
    expect(place).toBe(9 * MB + 8);
    expect(storage.requests).toBe(1);
  });
});

describe('the next visit', () => {
  const range = { start: 5 * MB, end: 8 * MB };

  it('has what was read, with no request', async () => {
    const file = await begin();
    await file.load([range, { start: SIZE - 1, end: SIZE }]);
    await file.save();
    const asked = storage.requests;

    const again = await RemoteFile.restore(entry(), async () => storage.request);
    expect(again?.restored).toBe(true);
    expect(again?.size).toBe(SIZE);
    expect(again?.bytes(range)).toEqual(bytes.slice(range.start, range.end));
    expect(again?.bytes({ start: SIZE - 1000, end: SIZE })).toEqual(bytes.slice(SIZE - 1000));
    expect(storage.requests).toBe(asked);
  });

  it('asks for a link when it needs more', async () => {
    const file = await begin();
    await file.load([range]);
    await file.save();
    const again = await RemoteFile.restore(entry(), async () => storage.request);
    await again?.load([{ start: 2 * MB, end: 2 * MB + 1 }]);
    expect(storage.links).toBe(2);
    expect(again?.bytes({ start: 2 * MB, end: 2 * MB + 1 })).toEqual(
      bytes.slice(2 * MB, 2 * MB + 1)
    );
  });

  it('begins again where the saved blocks are damaged', async () => {
    const file = await begin();
    await file.load([range]);
    await file.save();
    const { entries } = caches.bucket(CIRCUIT_H5_CACHE.name);
    const saved = entries.get(entry().key);
    if (!saved) throw new Error('not saved');
    saved.body.fill(0, 0, 200);
    expect(await RemoteFile.restore(entry(), async () => storage.request)).toBeNull();
    expect(entries.has(entry().key)).toBe(false);
  });

  it('has nothing after a few blocks only', async () => {
    const file = await begin();
    await file.load([{ start: 5 * MB, end: 5 * MB + 1 }]);
    await file.save();
    expect(await RemoteFile.restore(entry(), async () => storage.request)).toBeNull();
  });

  it('is prepared again only once the file has grown by an eighth', async () => {
    const file = await begin();
    const put = vi.spyOn(await caches.open(CIRCUIT_H5_CACHE.name), 'put');
    const saves = () => put.mock.calls.filter(([key]) => key === entry().key).length;
    await file.load([{ start: MB, end: 10 * MB }]);
    await file.save();
    expect(saves()).toBe(1);
    await file.load([{ start: 10 * MB, end: 11 * MB + 100 * KB }]);
    await file.save();
    expect(saves()).toBe(1);
    await file.load([{ start: 11 * MB + 100 * KB, end: SIZE }]);
    await file.save();
    expect(saves()).toBe(2);
  });

  it('goes on where the browser has no room for the blocks', async () => {
    const file = await begin();
    await file.load([range]);
    (await caches.open(CIRCUIT_H5_CACHE.name)).quotaBytes = 1000;
    await expect(file.save()).resolves.toBeUndefined();
    await file.load([{ start: 9 * MB, end: 9 * MB + 1 }]);
    expect(file.has({ start: 9 * MB, end: 9 * MB + 1 })).toBe(true);
  });
});

describe('a file that is let go', () => {
  it('ends what it was fetching', async () => {
    const file = await begin();
    storage.gate = new Promise(() => {});
    const loaded = file.load([{ start: 2 * MB, end: 10 * MB }]);
    const ended = expect(loaded).rejects.toBeInstanceOf(RemoteReadError);
    await vi.waitFor(() => expect(storage.parts).toHaveLength(6));
    storage.gate = Promise.resolve();
    file.close();
    await ended;
    expect(storage.parts).toHaveLength(6);
  });
});
