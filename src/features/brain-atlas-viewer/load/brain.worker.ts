import * as Comlink from 'comlink';

import { createBrainApi } from '@/features/brain-atlas-viewer/load/brain-api';
import { loadDraco } from '@/features/entities/em-cell-mesh/viewer/engine/load-draco';

async function loadTools() {
  const [{ MeshoptSimplifier: simplifier }, { MeshoptEncoder: encoder }] = await Promise.all([
    import('meshoptimizer/simplifier'),
    import('meshoptimizer/encoder'),
  ]);
  await Promise.all([simplifier.ready, encoder.ready]);
  return { simplifier, encoder };
}

async function loadDecoder() {
  const { MeshoptDecoder } = await import('meshoptimizer/decoder');
  await MeshoptDecoder.ready;
  return MeshoptDecoder;
}

Comlink.expose(createBrainApi(loadDraco, loadTools, loadDecoder));
