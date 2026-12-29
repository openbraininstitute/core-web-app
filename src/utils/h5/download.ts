/**
 * @file Small tools to download big data files (HDF5 files).
 *
 * What is inside:
 * - the errors we throw when a download fails
 * - a check that a file is a real HDF5 file, and a way to read its size from its first bytes
 * - a timer that stops a download when nothing comes in for 30 seconds
 *
 * @example
 * const stall = watchForStall();
 * const response = await fetch(url, { signal: stall.signal }); // stops if nothing comes in
 * stall.alive(); // say this each time some bytes arrive
 * stall.stop(); // say this when the download is done
 */

/** A file that could not be downloaded. */
export class AssetFetchError extends Error {
  /** The HTTP status, or 0 when the download failed without one. */
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'AssetFetchError';
    this.status = status;
  }
}

/**
 * The name to know a `RemoteReadError` by when it comes from a worker: its class is lost on the
 * way.
 */
export const REMOTE_READ_ERROR = 'RemoteReadError';

/** A part of a `RemoteFile` that could not be read. */
export class RemoteReadError extends AssetFetchError {
  constructor(status: number, message: string) {
    super(status, message);
    this.name = REMOTE_READ_ERROR;
  }
}

/** The eight bytes every HDF5 file begins with. */
export const HDF5_SIGNATURE = [0x89, 0x48, 0x44, 0x46, 0x0d, 0x0a, 0x1a, 0x0a];

/** Whether `head` is the eight bytes every HDF5 file begins with. */
export function isHDF5Signature(head: Uint8Array): boolean {
  return (
    head.length === HDF5_SIGNATURE.length && HDF5_SIGNATURE.every((byte, i) => head[i] === byte)
  );
}

const OFFSET_BYTES = 8;

const END_ADDRESS_PLACES: Partial<Record<number, { offsetBytes: number; end: number }>> = {
  0: { offsetBytes: 13, end: 40 },
  1: { offsetBytes: 13, end: 44 },
  2: { offsetBytes: 9, end: 28 },
  3: { offsetBytes: 9, end: 28 },
};

/**
 * The size of an HDF5 file, which its header gives, so a few bytes are enough to know it.
 *
 * @param head - the start of the file
 * @returns null when `head` is too short, or not a header this function knows
 */
export function hdf5SizeOf(head: Uint8Array): number | null {
  const version = head[HDF5_SIGNATURE.length];
  const place = END_ADDRESS_PLACES[version];
  if (!isHDF5Signature(head.subarray(0, HDF5_SIGNATURE.length)) || !place) return null;
  const { offsetBytes, end } = place;
  if (head[offsetBytes] !== OFFSET_BYTES || head.byteLength < end + OFFSET_BYTES) return null;
  return Number(new DataView(head.buffer, head.byteOffset).getBigUint64(end, true));
}

/**
 * How long a download may go with nothing arriving before it is given up on. A connection that
 * dies mid-transfer, as a phone's hotspot can, often never says so: the read just never returns,
 * and whatever waits on it waits for good. A slow download that keeps arriving is left alone.
 */
export const STALL_MS = 30_000;

/** Aborts a download with an error saying why once `STALL_MS` pass without `alive` being called. */
export function watchForStall() {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const alive = () => {
    clearTimeout(timer);
    timer = setTimeout(
      () =>
        controller.abort(
          new AssetFetchError(
            0,
            `The download stopped: nothing arrived for ${STALL_MS / 1000} seconds`
          )
        ),
      STALL_MS
    );
  };
  alive();
  return { signal: controller.signal, alive, stop: () => clearTimeout(timer) };
}

/** The body length a response promises, or null where it doesn't say. */
export function contentLength(response: Response): number | null {
  return Number(response.headers.get('content-length')) || null;
}
