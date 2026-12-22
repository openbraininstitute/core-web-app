/**
 * The spiny morphology pack's layout (Bluenaas, `app/core/spiny_morphology_pack/docs/format.md`): a header, a JSON
 * index, then sections on 4-byte boundaries, read in three parts by byte range.
 */
import { SPINY_MORPHOLOGY_PACK_VERSION } from '@/api/small-scale-simulator/cell-morphology/spiny-morphology-pack-format';

import type { TPackIndex } from '../types';

/** `SMPK`, little-endian. */
const MAGIC = 0x4b504d53;
const HEADER_BYTES = 12;

/** The bytes are not a pack this viewer reads. */
export class PackFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PackFormatError';
  }
}

/** Bluenaas no longer has the pack of this digest. */
export class PackGoneError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PackGoneError';
  }
}

/** By its name, all that is left of the class once the error comes from a worker. */
export const isPackGone = (e: unknown) => e instanceof Error && e.name === 'PackGoneError';

/** The index of a pack whose first bytes are `bytes`, and where its sections start. */
export function readIndex(bytes: Uint8Array): { index: TPackIndex; base: number } {
  if (bytes.byteLength < HEADER_BYTES) throw new PackFormatError('pack shorter than its header');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, true) !== MAGIC) throw new PackFormatError('not a spiny morphology pack');
  const version = view.getUint16(4, true);
  if (version !== SPINY_MORPHOLOGY_PACK_VERSION) {
    throw new PackFormatError(`spiny morphology pack of version ${version}`);
  }
  const length = view.getUint32(8, true);
  if (HEADER_BYTES + length > bytes.byteLength) throw new PackFormatError('index cut short');
  const index: TPackIndex = JSON.parse(
    new TextDecoder().decode(bytes.subarray(HEADER_BYTES, HEADER_BYTES + length))
  );
  return { index, base: HEADER_BYTES + length };
}

/** A part's bytes, which start at `start` in the file, read a section at a time. */
export class PartReader {
  constructor(
    private readonly index: TPackIndex,
    private readonly base: number,
    private readonly bytes: Uint8Array,
    private readonly start: number
  ) {}

  /** The section's bytes, a view of the part's. */
  bytesOf(name: string): Uint8Array {
    const entry = this.index.sections.find((s) => s.name === name);
    if (!entry) throw new PackFormatError(`no section ${name}`);
    const at = this.base + entry.offset - this.start;
    if (at < 0 || at + entry.length > this.bytes.byteLength) {
      throw new PackFormatError(`section ${name} is not in this part`);
    }
    return this.bytes.subarray(at, at + entry.length);
  }

  /** The section as numbers of `Kind`, copied: a section starts on 4 bytes in the file, not in every part. */
  numbers<T extends Float32Array | Int32Array | Uint32Array>(
    name: string,
    Kind: { new (buffer: ArrayBuffer): T; BYTES_PER_ELEMENT: number }
  ): T {
    const bytes = this.bytesOf(name);
    if (bytes.byteLength % Kind.BYTES_PER_ELEMENT !== 0) {
      throw new PackFormatError(`section ${name} is not whole numbers`);
    }
    return new Kind(bytes.slice().buffer);
  }
}

/** The value of `field` per spine in the spine table, NaN where the pack has no such field. */
export function tableColumn(
  index: TPackIndex,
  table: Float32Array,
  field: string
): (s: number) => number {
  const column = index.fields.indexOf(field);
  const width = index.fields.length;
  return column < 0 ? () => Number.NaN : (s) => table[s * width + column];
}
