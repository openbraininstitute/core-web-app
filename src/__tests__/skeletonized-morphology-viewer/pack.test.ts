// @vitest-environment node

import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  isPackGone,
  PackFormatError,
  PartReader,
  readIndex,
  tableColumn,
} from '@/features/skeletonized-morphology-viewer/pack/format';
import {
  fetchRange,
  partCacheKey,
  readPart,
  SPINY_PACK_CACHE,
} from '@/features/skeletonized-morphology-viewer/pack/read-part';
import { readMorphology } from '@/features/skeletonized-morphology-viewer/worker/morphology-api';

import { FakeCacheStorage } from '../utils/fake-caches';
import { FIELDS, neuron, packBytes, spineTable } from './fixtures';

import type { TPackRequest } from '@/features/skeletonized-morphology-viewer/types';

function samplePack() {
  const { points, structure } = neuron();
  return packBytes({ table: spineTable(), points, structure: new Int32Array(structure) });
}

describe('the pack', () => {
  it("reads its index and the morphology part's sections", () => {
    const { bytes } = samplePack();
    const { index, base } = readIndex(bytes);
    expect(index.fields).toEqual(FIELDS);
    expect(base % 4).toBe(0);
    const part = new PartReader(index, base, bytes, 0);
    expect([...part.numbers('structure', Int32Array)]).toEqual([...neuron().structure]);
    const table = part.numbers('table', Float32Array);
    expect(tableColumn(index, table, 'section')(2)).toBe(3);
    expect(tableColumn(index, table, 'length')(1)).toBeCloseTo(0.9);
    expect(tableColumn(index, table, 'missing')(0)).toBeNaN();
  });

  it('refuses bytes of another kind or another version', () => {
    expect(() => readIndex(packBytes({}, { magic: 'MPAK' }).bytes)).toThrow(PackFormatError);
    expect(() => readIndex(packBytes({}, { version: 2 }).bytes)).toThrow(/version 2/);
    expect(() => readIndex(new Uint8Array(4))).toThrow(PackFormatError);
  });

  it('refuses a section that lies outside the part it reads', () => {
    const { bytes } = samplePack();
    const { index, base } = readIndex(bytes);
    const part = new PartReader(index, base, bytes.subarray(0, base + 8), 0);
    expect(() => part.bytesOf('structure')).toThrow(/not in this part/);
    expect(() => part.bytesOf('soma')).toThrow(/no section soma/);
  });

  it('measures the morphology part as it reads it', () => {
    const morphology = readMorphology(samplePack().bytes);
    expect(morphology.analysis.arbors.map((a) => a.name)).toEqual(['Apical 1', 'Basal 1']);
    expect(morphology.analysis.totals.spines).toBe(3);
    expect(morphology.analysis.totals.spineTypes).toEqual([2, 1]);
  });
});

describe('a part read from Bluenaas', () => {
  afterEach(() => vi.unstubAllGlobals());

  const request: TPackRequest = {
    url: 'https://bluenaas.test/cell-morphology/m/spiny-morphology-pack?sha256=abc',
    headers: { Authorization: 'Bearer t' },
    sha256: 'abc',
    parts: { morphology: [0, 8], view: [8, 20], full: [20, 40] },
  };

  it('is one range request, with the headers given', async () => {
    const fetch = vi.fn(async () => new Response(new Uint8Array(12), { status: 206 }));
    vi.stubGlobal('fetch', fetch);
    const bytes = await readPart(request, 'view', null, (b) => b);
    expect(bytes.byteLength).toBe(12);
    expect(fetch).toHaveBeenCalledWith(request.url, {
      headers: { Authorization: 'Bearer t', Range: 'bytes=8-19' },
      signal: undefined,
    });
  });

  it('fails where the server sends the whole file or bytes of another length', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(new Uint8Array(40), { status: 200 }))
    );
    await expect(fetchRange(request, 0, 8)).rejects.toThrow(/HTTP 200/);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(new Uint8Array(5), { status: 206 }))
    );
    await expect(fetchRange(request, 0, 8)).rejects.toThrow(/5 bytes, not 8/);
  });

  it.each([
    [404, true],
    [409, true],
    [502, false],
    [401, false],
  ])('tells a pack that is gone from another failure: HTTP %i', async (status, gone) => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(null, { status }))
    );
    const error = await fetchRange(request, 0, 8).catch((e: unknown) => e as Error);
    // As Comlink hands it over from the worker: its name and message on a plain Error.
    const { name, message } = error as Error;
    expect(isPackGone(Object.assign(new Error(message), { name }))).toBe(gone);
  });

  describe('and its cache', () => {
    const served = (byte: number) =>
      vi.fn(async () => new Response(new Uint8Array(8).fill(byte), { status: 206 }));
    const entries = () =>
      (caches as unknown as FakeCacheStorage).bucket(SPINY_PACK_CACHE.name).entries;
    const key = new URL(partCacheKey('abc', 'morphology')).href;
    const firstByte = (b: Uint8Array) => b[0];
    const refuse = (byte: number) => (b: Uint8Array) => {
      if (b[0] === byte) throw new Error('unreadable');
      return b[0];
    };

    it('is read again from the cache, without a request', async () => {
      vi.stubGlobal('caches', new FakeCacheStorage());
      vi.stubGlobal('fetch', served(7));
      expect(await readPart(request, 'morphology', SPINY_PACK_CACHE, firstByte)).toBe(7);
      const fetch = served(9);
      vi.stubGlobal('fetch', fetch);
      expect(await readPart(request, 'morphology', SPINY_PACK_CACHE, firstByte)).toBe(7);
      expect(fetch).not.toHaveBeenCalled();
    });

    it('drops a cached part it cannot read and fetches it again', async () => {
      vi.stubGlobal('caches', new FakeCacheStorage());
      vi.stubGlobal('fetch', served(1));
      await readPart(request, 'morphology', SPINY_PACK_CACHE, firstByte);
      vi.stubGlobal('fetch', served(2));
      expect(await readPart(request, 'morphology', SPINY_PACK_CACHE, refuse(1))).toBe(2);
      expect(entries().get(key)?.body[0]).toBe(2);
    });

    it('keeps no part it cannot read', async () => {
      vi.stubGlobal('caches', new FakeCacheStorage());
      vi.stubGlobal('fetch', served(1));
      await expect(readPart(request, 'morphology', SPINY_PACK_CACHE, refuse(1))).rejects.toThrow(
        /unreadable/
      );
      expect(entries().has(key)).toBe(false);
    });
  });
});
