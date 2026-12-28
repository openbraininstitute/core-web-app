/**
 * @file The biggest file we open in the browser: 2 GB.
 *
 * The library that reads these files, h5wasm, has 4 GB of memory at most. The file has to fit in
 * there, with everything we read from it. A bigger file would crash the tab without a word. So we
 * check the size first and show a clear message.
 *
 * @example
 * if (size > MAX_ASSET_BYTES) throw new Error('This file is too big for the browser');
 */

/** The largest file to open in the browser, in bytes. It leaves h5wasm room for its own work. */
export const MAX_ASSET_BYTES = 2 * 1024 * 1024 * 1024;
