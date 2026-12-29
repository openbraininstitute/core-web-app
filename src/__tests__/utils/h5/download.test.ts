import { describe, expect, it } from 'vitest';

import { HDF5_SIGNATURE, hdf5SizeOf } from '@/utils/h5/download';

const SIZE = 691_792_660;

function headOf(version: number, offsetBytesAt: number, endAt: number, offsetBytes = 8) {
  const head = new Uint8Array(96);
  head.set(HDF5_SIGNATURE);
  head[HDF5_SIGNATURE.length] = version;
  head[offsetBytesAt] = offsetBytes;
  new DataView(head.buffer).setBigUint64(endAt, BigInt(SIZE), true);
  return head;
}

describe('hdf5SizeOf', () => {
  it.each([
    [0, 13, 40],
    [1, 13, 44],
    [2, 9, 28],
    [3, 9, 28],
  ])('reads the size from a superblock of version %i', (version, offsetBytesAt, endAt) => {
    expect(hdf5SizeOf(headOf(version, offsetBytesAt, endAt))).toBe(SIZE);
  });

  it('reads it from within a larger buffer', () => {
    const buffer = new Uint8Array(200);
    buffer.set(headOf(0, 13, 40), 50);
    expect(hdf5SizeOf(buffer.subarray(50))).toBe(SIZE);
  });

  it('tells nothing of a version it does not know, of 4-byte addresses, or of another file', () => {
    expect(hdf5SizeOf(headOf(4, 9, 28))).toBeNull();
    expect(hdf5SizeOf(headOf(0, 13, 40, 4))).toBeNull();
    expect(hdf5SizeOf(new Uint8Array(96))).toBeNull();
  });

  it('tells nothing of a head that is too short', () => {
    expect(hdf5SizeOf(headOf(0, 13, 40).subarray(0, 47))).toBeNull();
    expect(hdf5SizeOf(headOf(0, 13, 40).subarray(0, 8))).toBeNull();
    expect(hdf5SizeOf(new Uint8Array(0))).toBeNull();
  });
});
