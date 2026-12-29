/**
 * Makes `drosophila-melanogaster.brain` from the public FlyEM Male CNS shapes (190 MB download).
 * Shapes: https://male-cns.janelia.org/download (CC BY 4.0).
 * Names and groups of the areas: https://www.ebi.ac.uk/ols4/ontologies/fbbt.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { inLanes, OUT, openViewerCode } from './shared.mjs';

const SOURCE = 'https://storage.googleapis.com/flyem-male-cns/rois';
const SHELL = 'brain-shell-v2.2/mesh/brain-shell';
const AREAS = 'fullbrain-roi-v4/mesh';
const FILE = 'drosophila-melanogaster.brain';
const NM_PER_UM = 1000;
const PRESENTATION = { up: [0, -1, 0], front: [0, 0, -1] };
const SMOOTHING = 6;
const KEPT = 0.1;
const LEAST_CORNERS = 3 * 6000;
const MOST_ERROR = 0.004;
const ONE_SIDED = new Set(['EB', 'FB', 'GNG', 'IB', 'NO', 'PB', 'PRW', 'SAD']);

const GROUPS = [
  {
    color: '#5B8FE0',
    areas: {
      ME: 'Medulla',
      LO: 'Lobula',
      LOP: 'Lobula plate',
      LA: 'Lamina',
      AME: 'Accessory medulla',
    },
  },
  {
    color: '#E0708A',
    areas: {
      CA: 'Mushroom body calyx',
      PED: 'Mushroom body pedunculus',
      gL: 'Mushroom body gamma lobe',
      aL: 'Mushroom body alpha lobe',
      "a'L": "Mushroom body alpha' lobe",
      bL: 'Mushroom body beta lobe',
      "b'L": "Mushroom body beta' lobe",
    },
  },
  {
    color: '#F0A03C',
    areas: {
      FB: 'Fan-shaped body',
      EB: 'Ellipsoid body',
      PB: 'Protocerebral bridge',
      NO: 'Nodulus',
      AB: 'Asymmetrical body',
    },
  },
  {
    color: '#D9C24A',
    areas: { LAL: 'Lateral accessory lobe', BU: 'Bulb', GA: 'Gall', ROB: 'Round body' },
  },
  {
    color: '#58B58C',
    areas: {
      AVLP: 'Anterior ventrolateral protocerebrum',
      PVLP: 'Posterior ventrolateral protocerebrum',
      PLP: 'Posterior lateral protocerebrum',
      WED: 'Wedge',
      AOTU: 'Anterior optic tubercle',
    },
  },
  { color: '#8AC26A', areas: { LH: 'Lateral horn' } },
  {
    color: '#9A7BD8',
    areas: {
      SMP: 'Superior medial protocerebrum',
      SLP: 'Superior lateral protocerebrum',
      SIP: 'Superior intermediate protocerebrum',
    },
  },
  {
    color: '#C77BC9',
    areas: {
      SCL: 'Superior clamp',
      ICL: 'Inferior clamp',
      IB: 'Inferior bridge',
      CRE: 'Crepine',
      ATL: 'Antler',
      RUB: 'Rubus',
    },
  },
  { color: '#E8825A', areas: { AL: 'Antennal lobe' } },
  {
    color: '#4FB3BF',
    areas: {
      VES: 'Vest',
      SPS: 'Superior posterior slope',
      IPS: 'Inferior posterior slope',
      GOR: 'Gorget',
      EPA: 'Epaulette',
    },
  },
  {
    color: '#B08D74',
    areas: {
      SAD: 'Saddle',
      AMMC: 'Antennal mechanosensory and motor center',
      FLA: 'Flange',
      PRW: 'Prow',
      CAN: 'Cantle',
    },
  },
  { color: '#7F93A8', areas: { GNG: 'Gnathal ganglion' } },
];

const LIGHTEST = 0.36;

function shade(hex, step, steps) {
  const mix = steps > 1 ? (LIGHTEST * step) / (steps - 1) : 0;
  const channels = [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
  return `#${channels
    .map((value) =>
      Math.round(value + (255 - value) * mix)
        .toString(16)
        .padStart(2, '0')
    )
    .join('')}`;
}

async function fetchMesh(path) {
  const response = await fetch(`${SOURCE}/${encodeURI(path)}.ngmesh`);
  if (!response.ok) throw new Error(`${response.status} for ${path}`);
  const bytes = await response.arrayBuffer();
  const vertices = new DataView(bytes).getUint32(0, true);
  return {
    positions: new Float32Array(bytes, 4, 3 * vertices).map((value) => value / NM_PER_UM),
    indices: new Uint32Array(bytes, 4 + 12 * vertices),
  };
}

function joined(meshes) {
  const positions = new Float32Array(meshes.reduce((sum, mesh) => sum + mesh.positions.length, 0));
  const indices = new Uint32Array(meshes.reduce((sum, mesh) => sum + mesh.indices.length, 0));
  let vertices = 0;
  let corners = 0;
  for (const mesh of meshes) {
    const first = vertices / 3;
    positions.set(mesh.positions, vertices);
    indices.set(
      mesh.indices.map((vertex) => vertex + first),
      corners
    );
    vertices += mesh.positions.length;
    corners += mesh.indices.length;
  }
  return { positions, indices };
}

const { tools, load, close } = await openViewerCode();

function decimate({ positions, indices }) {
  const most = Math.max(LEAST_CORNERS, 3 * Math.floor((indices.length * KEPT) / 3));
  if (indices.length <= most) return { positions, indices };
  const [fewer] = tools.simplifier.simplify(indices, positions, 3, most, MOST_ERROR);
  const [remap, vertices] = tools.simplifier.compactMesh(fewer);
  const kept = new Float32Array(3 * vertices);
  remap.forEach((to, from) => {
    if (to < vertices) kept.set(positions.subarray(3 * from, 3 * from + 3), 3 * to);
  });
  return { positions: kept, indices: fewer };
}

try {
  const { buildSurface, place, placementOf, signedVolume } = await load('load/surface.ts');
  const { thinSurface } = await load('load/thin.ts');
  const { packBrain } = await load('load/pack.ts');

  const outside = await fetchMesh(SHELL);
  const placement = placementOf(outside.positions, PRESENTATION);
  const surfaceOf = (mesh) => {
    const { positions, indices } = decimate(mesh);
    const placed = { positions: place(positions, placement), indices };
    return thinSurface(buildSurface(placed, SMOOTHING), tools);
  };

  const areas = GROUPS.flatMap(({ color, areas: inGroup }) =>
    Object.entries(inGroup).map(([acronym, name], step, { length }) => ({
      id: acronym,
      name,
      acronym,
      color: shade(color, step, length),
    }))
  );
  const parts = await inLanes(areas, async (area) => {
    const files = ONE_SIDED.has(area.id) ? [area.id] : [`${area.id}(L)`, `${area.id}(R)`];
    const meshes = await Promise.all(files.map((file) => fetchMesh(`${AREAS}/${file}`)));
    const volume = meshes.reduce(
      (sum, { positions, indices }) => sum + Math.abs(signedVolume(positions, indices)) / 6,
      0
    );
    return { ...area, volume: Math.round(volume), surface: surfaceOf(joined(meshes)) };
  });

  const file = packBrain({ placement, shell: surfaceOf(outside), parts }, tools.encoder);
  writeFileSync(join(OUT, FILE), file);
  console.log(`${FILE}  ${parts.length} areas  ${(file.length / 1e6).toFixed(2)} MB`);
} finally {
  await close();
}
