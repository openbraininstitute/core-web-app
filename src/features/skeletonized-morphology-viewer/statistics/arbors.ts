/**
 * Arbors, sections and their measures, from the file's points and structure alone. The definitions are those of
 * Marwan's reference page (skeletonized_morphology_visualization), so the numbers can be compared with it.
 */
import {
  SWC_APICAL,
  SWC_AXON,
  SWC_BASAL,
  SWC_SOMA,
} from '@/features/entities/cell-morphology/morpho-viewer/engine/swc';

import type {
  IArbor,
  TAnalysis,
  TFoundArbor,
  TMeasures,
  TSectionRows,
  TSpineInput,
  TVec3,
} from '../types';

export const NEURITE_NAMES: Record<number, string> = {
  [SWC_AXON]: 'Axon',
  [SWC_BASAL]: 'Basal',
  [SWC_APICAL]: 'Apical',
};
/** Neurite types listed first, in this order; the others follow by type number. */
const ARBOR_TYPE_ORDER = [SWC_APICAL, SWC_BASAL, SWC_AXON];
export const SHOLL_STEP_UM = 10;
/** A spine further than this from every point of its section is given to the nearest section instead. */
const SPINE_REACH_UM = 3;

function emptyMeasures(typeCount: number): TMeasures {
  return {
    sections: 0,
    branchPoints: 0,
    terminals: 0,
    maxOrder: 0,
    length: 0,
    maxPath: 0,
    maxRadial: 0,
    meanDiameter: 0,
    surface: 0,
    volume: 0,
    spines: 0,
    density: 0,
    spineTypes: new Array(typeCount).fill(0),
  };
}

const GRID_CELL_UM = 5;

/** The row of the neurite point nearest a position, by a grid of the points built on the first ask; -1 for none. */
function nearestRowFinder(
  P: Float32Array,
  first: Int32Array,
  end: Int32Array,
  skip: (r: number) => boolean
): (x: number, y: number, z: number) => number {
  let grid: {
    cells: Map<number, number[]>;
    rowOf: Int32Array;
    min: TVec3;
    dims: TVec3;
  } | null = null;
  const build = () => {
    const rowOf = new Int32Array(P.length / 4).fill(-1);
    const min: TVec3 = [Infinity, Infinity, Infinity];
    const max: TVec3 = [-Infinity, -Infinity, -Infinity];
    for (let r = 0; r < first.length; r++) {
      if (skip(r)) continue;
      for (let i = first[r]; i < end[r]; i++) {
        rowOf[i] = r;
        for (let k = 0; k < 3; k++) {
          min[k] = Math.min(min[k], P[i * 4 + k]);
          max[k] = Math.max(max[k], P[i * 4 + k]);
        }
      }
    }
    const dims = [0, 1, 2].map((k) =>
      max[k] >= min[k] ? Math.floor((max[k] - min[k]) / GRID_CELL_UM) + 1 : 0
    ) as TVec3;
    const cells = new Map<number, number[]>();
    for (let i = 0; i < rowOf.length; i++) {
      if (rowOf[i] < 0) continue;
      const [cx, cy, cz] = [0, 1, 2].map((k) => Math.floor((P[i * 4 + k] - min[k]) / GRID_CELL_UM));
      const key = (cx * dims[1] + cy) * dims[2] + cz;
      const cell = cells.get(key);
      if (cell) cell.push(i);
      else cells.set(key, [i]);
    }
    return { cells, rowOf, min, dims };
  };

  return (x, y, z) => {
    grid ??= build();
    const { cells, rowOf, min, dims } = grid;
    if (cells.size === 0) return -1;
    const q = [x, y, z];
    const at = [0, 1, 2].map((k) => Math.floor((q[k] - min[k]) / GRID_CELL_UM));
    const reach = Math.max(...[0, 1, 2].map((k) => Math.max(at[k], dims[k] - 1 - at[k])));
    let best = Infinity;
    let bestPoint = -1;
    const visit = (cx: number, cy: number, cz: number) => {
      if (cx < 0 || cy < 0 || cz < 0 || cx >= dims[0] || cy >= dims[1] || cz >= dims[2]) return;
      const cell = cells.get((cx * dims[1] + cy) * dims[2] + cz);
      if (!cell) return;
      for (const i of cell) {
        const d = (P[i * 4] - x) ** 2 + (P[i * 4 + 1] - y) ** 2 + (P[i * 4 + 2] - z) ** 2;
        if (d < best || (d === best && i < bestPoint)) {
          best = d;
          bestPoint = i;
        }
      }
    };
    for (let k = 0; k <= reach; k++) {
      for (let dx = -k; dx <= k; dx++) {
        for (let dy = -k; dy <= k; dy++) {
          const side = Math.abs(dx) === k || Math.abs(dy) === k;
          for (let dz = -k; dz <= k; dz += side || k === 0 ? 1 : 2 * k) {
            visit(at[0] + dx, at[1] + dy, at[2] + dz);
          }
        }
      }
      // Every point not yet seen is in a cell more than k cells away, so at least k cells' width off.
      if (bestPoint >= 0 && best <= (k * GRID_CELL_UM) ** 2) break;
    }
    return bestPoint < 0 ? -1 : rowOf[bestPoint];
  };
}

/**
 * `points` are x, y, z and diameter per point; `structure` is the first point, type and parent per section, row 0 the
 * soma, as the H5 stores them.
 */
export function analyse(
  points: Float32Array,
  structure: Int32Array,
  spines?: TSpineInput
): TAnalysis {
  const P = points;
  const N = P.length / 4;
  const R = structure.length / 3;
  const first = new Int32Array(R);
  const end = new Int32Array(R);
  const type = new Int32Array(R);
  const parent = new Int32Array(R);
  for (let r = 0; r < R; r++) {
    first[r] = structure[r * 3];
    type[r] = structure[r * 3 + 1];
    parent[r] = structure[r * 3 + 2];
    end[r] = r + 1 < R ? structure[(r + 1) * 3] : N;
  }
  const isSoma = (r: number) => type[r] === SWC_SOMA;
  const isRoot = (r: number) =>
    !isSoma(r) && (parent[r] < 0 || parent[r] >= R || isSoma(parent[r]));

  const c = [0, 0, 0];
  let cn = 0;
  const add = (i: number) => {
    c[0] += P[i * 4];
    c[1] += P[i * 4 + 1];
    c[2] += P[i * 4 + 2];
    cn++;
  };
  for (let r = 0; r < R; r++) {
    if (isSoma(r)) for (let i = first[r]; i < end[r]; i++) add(i);
  }
  if (cn === 0) {
    for (let r = 0; r < R; r++) if (isRoot(r) && end[r] > first[r]) add(first[r]);
  }
  const centre: TVec3 = cn ? [c[0] / cn, c[1] / cn, c[2] / cn] : [0, 0, 0];
  const radial = (i: number) =>
    Math.hypot(P[i * 4] - centre[0], P[i * 4 + 1] - centre[1], P[i * 4 + 2] - centre[2]);
  let radiusSum = 0;
  let radiusCount = 0;
  let single = 0;
  for (let r = 0; r < R; r++) {
    if (!isSoma(r)) continue;
    for (let i = first[r]; i < end[r]; i++) {
      radiusSum += radial(i);
      radiusCount++;
      single = P[i * 4 + 3] / 2;
    }
  }
  const somaRadius = radiusCount > 1 ? radiusSum / radiusCount : single;

  const length = new Float64Array(R);
  const area = new Float64Array(R);
  const volume = new Float64Array(R);
  const diamLen = new Float64Array(R);
  const maxRadial = new Float64Array(R);
  for (let r = 0; r < R; r++) {
    if (isSoma(r)) continue;
    for (let i = first[r]; i < end[r]; i++) maxRadial[r] = Math.max(maxRadial[r], radial(i));
    for (let i = first[r]; i + 1 < end[r]; i++) {
      const h = Math.hypot(
        P[i * 4 + 4] - P[i * 4],
        P[i * 4 + 5] - P[i * 4 + 1],
        P[i * 4 + 6] - P[i * 4 + 2]
      );
      const r0 = P[i * 4 + 3] / 2;
      const r1 = P[i * 4 + 7] / 2;
      length[r] += h;
      area[r] += Math.PI * (r0 + r1) * Math.sqrt((r0 - r1) ** 2 + h * h);
      volume[r] += ((Math.PI * h) / 3) * (r0 * r0 + r0 * r1 + r1 * r1);
      diamLen[r] += (r0 + r1) * h;
    }
  }

  const kids: number[][] = Array.from({ length: R }, () => []);
  for (let r = 0; r < R; r++) {
    if (!isSoma(r) && parent[r] >= 0 && parent[r] < R) kids[parent[r]].push(r);
  }
  const arborOf = new Int32Array(R).fill(-1);
  const order = new Int32Array(R);
  const pathStart = new Float64Array(R);
  const roots: number[] = [];
  for (let r = 0; r < R; r++) if (isRoot(r)) roots.push(r);
  for (const [a, root] of roots.entries()) {
    arborOf[root] = a;
    const stack = [root];
    while (stack.length) {
      const r = stack.pop() as number;
      for (const k of kids[r]) {
        arborOf[k] = a;
        order[k] = order[r] + 1;
        pathStart[k] = pathStart[r] + length[r];
        stack.push(k);
      }
    }
  }

  const typeCount = spines?.typeCount ?? 0;
  const found: TFoundArbor[] = roots.map((root) => ({
    ...emptyMeasures(typeCount),
    root,
    type: type[root],
    rows: [],
    diamLen: 0,
    min: [Infinity, Infinity, Infinity],
    max: [-Infinity, -Infinity, -Infinity],
  }));
  for (let r = 0; r < R; r++) {
    const a = arborOf[r];
    if (a < 0) continue;
    const A = found[a];
    A.rows.push(r);
    A.sections++;
    if (kids[r].length >= 2) A.branchPoints++;
    if (kids[r].length === 0) A.terminals++;
    A.maxOrder = Math.max(A.maxOrder, order[r]);
    A.length += length[r];
    A.surface += area[r];
    A.volume += volume[r];
    A.diamLen += diamLen[r];
    A.maxPath = Math.max(A.maxPath, pathStart[r] + length[r]);
    A.maxRadial = Math.max(A.maxRadial, maxRadial[r]);
    for (let i = first[r]; i < end[r]; i++) {
      for (let k = 0; k < 3; k++) {
        A.min[k] = Math.min(A.min[k], P[i * 4 + k]);
        A.max[k] = Math.max(A.max[k], P[i * 4 + k]);
      }
    }
  }

  const spineCount = spines ? spines.sections.length : 0;
  const spineArborRaw = new Int32Array(spineCount).fill(-1);
  const spineRow = new Int32Array(spineCount).fill(-1);
  const rowSpines = new Int32Array(R);
  let reassigned = 0;
  if (spines) {
    const d2 = (i: number, x: number, y: number, z: number) =>
      (P[i * 4] - x) ** 2 + (P[i * 4 + 1] - y) ** 2 + (P[i * 4 + 2] - z) ** 2;
    const nearestRow = nearestRowFinder(P, first, end, isSoma);
    for (let s = 0; s < spineCount; s++) {
      const x = spines.positions[s * 3];
      const y = spines.positions[s * 3 + 1];
      const z = spines.positions[s * 3 + 2];
      let row = spines.sections[s];
      let ok = row >= 0 && row < R && !isSoma(row);
      if (ok) {
        let best = Infinity;
        for (let i = first[row]; i < end[row]; i++) best = Math.min(best, d2(i, x, y, z));
        ok = best <= SPINE_REACH_UM ** 2;
      }
      if (!ok) {
        reassigned++;
        row = nearestRow(x, y, z);
      }
      spineRow[s] = row;
      if (row < 0) continue;
      spineArborRaw[s] = arborOf[row];
      rowSpines[row]++;
      const A = found[arborOf[row]];
      if (!A) continue;
      A.spines++;
      A.spineTypes[spines.types[s]]++;
    }
  }

  const typeRank = (t: number) => {
    const at = ARBOR_TYPE_ORDER.indexOf(t);
    return at < 0 ? ARBOR_TYPE_ORDER.length + t : at;
  };
  const sorted = [...found.keys()].sort(
    (x, y) => typeRank(found[x].type) - typeRank(found[y].type) || found[y].length - found[x].length
  );
  const displayOf = new Int32Array(found.length);
  const rank: Record<number, number> = {};
  const arbors: IArbor[] = sorted.map((a, index) => {
    const { diamLen: dl, ...A } = found[a];
    displayOf[a] = index;
    rank[A.type] = (rank[A.type] ?? 0) + 1;
    return {
      ...A,
      index,
      name: `${NEURITE_NAMES[A.type] ?? `Type ${A.type}`} ${rank[A.type]}`,
      meanDiameter: A.length > 0 ? dl / A.length : 0,
      density: A.length > 0 ? A.spines / A.length : 0,
    };
  });
  const rowArbor = new Int32Array(R).fill(-1);
  for (let r = 0; r < R; r++) if (arborOf[r] >= 0) rowArbor[r] = displayOf[arborOf[r]];
  const spineArbor = spineArborRaw.map((a) => (a >= 0 ? displayOf[a] : -1));

  const sum = (pick: (a: IArbor) => number) => arbors.reduce((n, A) => n + pick(A), 0);
  const most = (pick: (a: IArbor) => number) => Math.max(0, ...arbors.map(pick));
  const totalLength = sum((A) => A.length);
  const totalSpines = sum((A) => A.spines);
  const totals: TMeasures = {
    sections: sum((A) => A.sections),
    branchPoints: sum((A) => A.branchPoints),
    terminals: sum((A) => A.terminals),
    maxOrder: most((A) => A.maxOrder),
    length: totalLength,
    maxPath: most((A) => A.maxPath),
    maxRadial: most((A) => A.maxRadial),
    meanDiameter: totalLength > 0 ? found.reduce((n, A) => n + A.diamLen, 0) / totalLength : 0,
    surface: sum((A) => A.surface),
    volume: sum((A) => A.volume),
    spines: totalSpines,
    density: totalLength > 0 ? totalSpines / totalLength : 0,
    spineTypes: Array.from({ length: typeCount }, (_, t) => sum((A) => A.spineTypes[t])),
  };

  const radii: number[] = [];
  for (let r = SHOLL_STEP_UM; r <= totals.maxRadial + SHOLL_STEP_UM; r += SHOLL_STEP_UM) {
    radii.push(r);
  }
  const counts = arbors.map(() => new Int32Array(radii.length));
  for (let r = 0; r < R; r++) {
    if (rowArbor[r] < 0) continue;
    const count = counts[rowArbor[r]];
    for (let i = first[r]; i + 1 < end[r]; i++) {
      const a = radial(i);
      const b = radial(i + 1);
      const lo = Math.min(a, b);
      const hi = Math.max(a, b);
      for (
        let k = Math.max(0, Math.floor(lo / SHOLL_STEP_UM));
        k < radii.length && radii[k] <= hi;
        k++
      ) {
        if (lo < radii[k]) count[k]++;
      }
    }
  }

  const meanDiameter = new Float64Array(R);
  for (let r = 0; r < R; r++) meanDiameter[r] = length[r] > 0 ? diamLen[r] / length[r] : 0;

  const rows: TSectionRows = {
    first,
    end,
    type,
    parent,
    arbor: rowArbor,
    order,
    length,
    pathStart,
    meanDiameter,
    spines: rowSpines,
  };
  return {
    arbors,
    totals,
    soma: { centre, radius: somaRadius },
    rows,
    sholl: { step: SHOLL_STEP_UM, radii, counts },
    spineArbor,
    spineRow,
    reassigned,
    unassigned: spineArbor.reduce((n, a) => n + (a < 0 ? 1 : 0), 0),
  };
}
