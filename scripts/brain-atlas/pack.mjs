import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

import { MeshoptEncoder } from 'meshoptimizer/encoder';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import { createServer } from 'vite';

const ROOT = join(fileURLToPath(import.meta.url), '../../..');
const FEATURE = '/src/features/brain-atlas-viewer';
const OUT = join(ROOT, 'public/images/species-brains');
const CELLS_SIDE = 144;
const DOWNLOADS_AT_ONCE = 8;
const PAGE_SIZE = 100;
const MESH_LABEL = 'brain_atlas_region_mesh';
const MESH_TYPE = 'model/gltf-binary';

const { ENTITYCORE_URL, ENTITYCORE_TOKEN, CELL_API_URL, CIRCUIT_ID } = process.env;
const [taxonomyId, name, ...cellRegionIds] = process.argv.slice(2);

if (!ENTITYCORE_URL || !ENTITYCORE_TOKEN || !taxonomyId || !name) {
  console.error(
    'ENTITYCORE_URL=… ENTITYCORE_TOKEN=… node scripts/brain-atlas/pack.mjs <taxonomy id> <file name> [region id with cells …]'
  );
  process.exit(1);
}

async function get(url) {
  const asked = await fetch(url, {
    headers: { Authorization: `Bearer ${ENTITYCORE_TOKEN}` },
    redirect: 'manual',
  });
  const moved = asked.headers.get('location');
  const response = moved ? await fetch(moved) : asked;
  if (!response.ok) throw new Error(`${response.status} for ${url}`);
  return response;
}

async function getAll(path) {
  const rows = [];
  for (let page = 1; ; page += 1) {
    const mark = path.includes('?') ? '&' : '?';
    const url = `${ENTITYCORE_URL}${path}${mark}page=${page}&page_size=${PAGE_SIZE}`;
    const { data } = await (await get(url)).json();
    rows.push(...data);
    if (data.length < PAGE_SIZE) return rows;
  }
}

async function inLanes(items, run) {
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

const require = createRequire(import.meta.url);
const loadDraco = () =>
  require('draco3dgltf/draco_decoder_gltf_nodejs.js')({
    wasmBinary: readFileSync(require.resolve('draco3dgltf/draco_decoder_gltf.wasm')),
  });

const vite = await createServer({
  root: ROOT,
  configFile: false,
  logLevel: 'error',
  resolve: { tsconfigPaths: true },
  server: { middlewareMode: true, hmr: false, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true },
});

try {
  const { createBrainApi, readCells } = await vite.ssrLoadModule(`${FEATURE}/load/brain-api.ts`);
  const { splatCells } = await vite.ssrLoadModule(`${FEATURE}/load/cells.ts`);
  const { packBrain, packCells } = await vite.ssrLoadModule(`${FEATURE}/load/pack.ts`);
  const { lightSurface } = await vite.ssrLoadModule(`${FEATURE}/load/thin.ts`);
  const { chooseParts, colorsByAcronym, findRegion, toRegionNode } = await vite.ssrLoadModule(
    `${FEATURE}/helpers.ts`
  );
  const { ATLAS_PRESENTATIONS, PART_BUDGET } = await vite.ssrLoadModule(`${FEATURE}/constants.ts`);

  await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready]);
  const tools = { simplifier: MeshoptSimplifier, encoder: MeshoptEncoder };
  const api = createBrainApi(loadDraco, async () => tools);

  const hierarchies = await getAll('/brain-region-hierarchy');
  const hierarchy = hierarchies.find(({ species }) => species?.taxonomy_id === taxonomyId);
  if (!hierarchy) throw new Error(`No hierarchy for ${taxonomyId}`);
  const atlases = await getAll('/brain-atlas');
  const atlas = atlases.find(({ hierarchy_id }) => hierarchy_id === hierarchy.id);
  if (!atlas) throw new Error(`No atlas for ${taxonomyId}`);
  const tree = toRegionNode(
    await (await get(`${ENTITYCORE_URL}/brain-region-hierarchy/${hierarchy.id}/hierarchy`)).json()
  );

  const meshes = new Map();
  for (const row of await getAll(`/brain-atlas/${atlas.id}/regions`)) {
    const asset = row.assets.find(
      ({ label, content_type }) => label === MESH_LABEL && content_type === MESH_TYPE
    );
    if (asset) {
      meshes.set(row.brain_region_id, {
        path: `/brain-atlas-region/${row.id}/assets/${asset.id}/download`,
        bytes: asset.size,
        volume: row.volume ?? 0,
      });
    }
  }

  const presentation = ATLAS_PRESENTATIONS[taxonomyId];
  const surfaceOf = async (regionId, placement) => {
    const { path } = meshes.get(regionId);
    const bytes = await (await get(`${ENTITYCORE_URL}${path}`)).arrayBuffer();
    return api.surface(bytes, presentation, placement, null);
  };
  const { surface: shell, placement } = await surfaceOf(tree.id, null);

  const surfaces = new Map();
  mkdirSync(OUT, { recursive: true });
  const write = (file, bytes) => {
    writeFileSync(join(OUT, file), bytes);
    console.log(`${file}  ${(bytes.length / 1e6).toFixed(2)} MB`);
  };

  for (const [level, suffix] of [
    ['preview', '-preview'],
    ['full', ''],
  ]) {
    const chosen = chooseParts(tree, meshes, PART_BUDGET[level]).filter(({ id }) => id !== tree.id);
    const parts = await inLanes(chosen, async (part) => {
      if (!surfaces.has(part.id)) {
        surfaces.set(part.id, (await surfaceOf(part.id, placement)).surface);
      }
      const { acronym } = findRegion(tree, part.id);
      const { volume } = meshes.get(part.id);
      return { ...part, acronym, volume, surface: surfaces.get(part.id) };
    });
    write(`${name}${suffix}.brain`, packBrain({ placement, shell, parts }, MeshoptEncoder));
    if (level === 'full') {
      const light = (surface) => (parts.length > 0 ? lightSurface(surface, tools) : surface);
      const card = {
        placement,
        shell: light(shell),
        parts: parts.map((part) => ({ ...part, surface: light(part.surface) })),
      };
      write(`${name}-card.brain`, packBrain(card, MeshoptEncoder));
    }
  }

  for (const regionId of CELL_API_URL && CIRCUIT_ID ? cellRegionIds : []) {
    const { annotation } = findRegion(tree, regionId);
    const url = `${CELL_API_URL}/circuit?circuit_id=${encodeURIComponent(CIRCUIT_ID)}&region=${annotation}&how=arrow`;
    const response = await fetch(url, { headers: { 'nexus-token': ENTITYCORE_TOKEN } });
    if (!response.ok) throw new Error(`${response.status} for the cells of ${regionId}`);
    const cells = readCells(await response.arrayBuffer(), colorsByAcronym(tree));
    const volume = packCells(splatCells(cells, placement, CELLS_SIDE));
    write(`${name}-${annotation}.cells`, gzipSync(volume, { level: 9 }));
  }
  console.log(`atlas ${atlas.id}`);
} finally {
  await vite.close();
}
