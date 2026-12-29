import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { MeshoptEncoder } from 'meshoptimizer/encoder';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import { createServer } from 'vite';

const ROOT = join(fileURLToPath(import.meta.url), '../../..');
const FEATURE = '/src/features/brain-atlas-viewer';
const DOWNLOADS_AT_ONCE = 8;

export const OUT = join(ROOT, 'public/images/species-brains');

export async function inLanes(items, run) {
  const results = new Array(items.length);
  let next = 0;
  const lane = async () => {
    while (next < items.length) {
      const at = next;
      next += 1;
      results[at] = await run(items[at]);
    }
  };
  await Promise.all(Array.from({ length: DOWNLOADS_AT_ONCE }, lane));
  return results;
}

export async function openViewerCode() {
  const vite = await createServer({
    root: ROOT,
    configFile: false,
    logLevel: 'error',
    resolve: { tsconfigPaths: true },
    server: { middlewareMode: true, hmr: false, watch: null, ws: false },
    optimizeDeps: { noDiscovery: true },
  });
  await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready]);
  return {
    tools: { simplifier: MeshoptSimplifier, encoder: MeshoptEncoder },
    load: (file) => vite.ssrLoadModule(`${FEATURE}/${file}`),
    close: () => vite.close(),
  };
}
