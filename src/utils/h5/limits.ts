/**
 * The largest asset we will pull into the WASM filesystem.
 *
 * h5wasm is a 32-bit build, so the whole heap — this file, plus every column
 * h5wasm materialises out of it while reading — shares a 4 GiB address space,
 * and MEMFS holds the file as one contiguous allocation. Past a certain size
 * the download does not fail so much as the tab dies, several layers from
 * anything that names a cause.
 *
 * A ceiling here turns that into a sentence. It is deliberately not the
 * theoretical maximum: leaving room for h5wasm's own working set is the point.
 */
export const MAX_ASSET_BYTES = 2 * 1024 * 1024 * 1024;
