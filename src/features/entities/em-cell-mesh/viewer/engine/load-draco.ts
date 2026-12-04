/** Draco's decoder for a worker; imported by worker entry files only. */
import createDecoderModule from 'draco3dgltf/draco_decoder_gltf_nodejs.js';

const WASM_URL = new URL('draco3dgltf/draco_decoder_gltf.wasm', import.meta.url);

export async function loadDraco(): Promise<unknown> {
  // The Emscripten glue is Draco's Node build, which runs in a browser too once it is handed the WASM bytes.
  const response = await fetch(WASM_URL);
  if (!response.ok) throw new Error(`could not load the Draco decoder (HTTP ${response.status})`);
  return createDecoderModule({ wasmBinary: await response.arrayBuffer() });
}
