/**
 * The section of each vertex of the tube mesh: the nearest segment of the same neurite type. The mesher gives a type
 * per vertex and no section.
 */
import { SWC_SOMA } from '@/features/entities/cell-morphology/morpho-viewer/engine/swc';

const CELL_UM = 1;
/** Rings of cells searched around a vertex's own before it is left without a section. */
const RINGS = 3;

/**
 * The structure row of each vertex, -1 where none was found. `positions` are in the tube's frame, which `shift` takes
 * to the file's; `points` are x, y, z, diameter, and `structure` first point, type, parent per row.
 */
export function assignSections(
  positions: Float32Array,
  vertexTypes: Uint8Array,
  shift: [number, number, number],
  points: Float32Array,
  structure: Int32Array
): Int32Array {
  const P = points;
  const S = structure;
  const N = P.length / 4;
  const R = S.length / 3;
  const segA: number[] = [];
  const segB: number[] = [];
  const segRow: number[] = [];
  for (let r = 0; r < R; r++) {
    if (S[r * 3 + 1] === SWC_SOMA) continue;
    const first = S[r * 3];
    const end = r + 1 < R ? S[(r + 1) * 3] : N;
    const parent = S[r * 3 + 2];
    if (parent >= 0 && S[parent * 3 + 1] !== SWC_SOMA) {
      segA.push((parent + 1 < R ? S[(parent + 1) * 3] : N) - 1);
      segB.push(first);
      segRow.push(r);
    }
    for (let i = first; i + 1 < end; i++) {
      segA.push(i);
      segB.push(i + 1);
      segRow.push(r);
    }
  }

  const lo = [Infinity, Infinity, Infinity];
  for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) lo[k] = Math.min(lo[k], P[i * 4 + k] - 8);
  const cell = (v: number, k: number) => Math.floor((v - lo[k]) / CELL_UM);
  const key = (x: number, y: number, z: number) => (x * 4099 + y) * 4099 + z;
  // Each segment goes in every cell its surface can reach, so a vertex mostly looks in its own cell.
  const grid = new Map<number, number[]>();
  for (let s = 0; s < segRow.length; s++) {
    const a = segA[s] * 4;
    const b = segB[s] * 4;
    const reach = Math.max(P[a + 3], P[b + 3]) * 0.75 + 0.25;
    const c0 = [0, 1, 2].map((k) => cell(Math.min(P[a + k], P[b + k]) - reach, k));
    const c1 = [0, 1, 2].map((k) => cell(Math.max(P[a + k], P[b + k]) + reach, k));
    for (let x = c0[0]; x <= c1[0]; x++) {
      for (let y = c0[1]; y <= c1[1]; y++) {
        for (let z = c0[2]; z <= c1[2]; z++) {
          const k = key(x, y, z);
          const list = grid.get(k);
          if (list) list.push(s);
          else grid.set(k, [s]);
        }
      }
    }
  }

  /** How far the vertex is from the segment's surface, as the file's radii give it. */
  const away = (s: number, x: number, y: number, z: number): number => {
    const a = segA[s] * 4;
    const b = segB[s] * 4;
    const dx = P[b] - P[a];
    const dy = P[b + 1] - P[a + 1];
    const dz = P[b + 2] - P[a + 2];
    const l2 = dx * dx + dy * dy + dz * dz;
    const t =
      l2 > 0
        ? Math.min(
            1,
            Math.max(0, ((x - P[a]) * dx + (y - P[a + 1]) * dy + (z - P[a + 2]) * dz) / l2)
          )
        : 0;
    const d = Math.hypot(x - P[a] - dx * t, y - P[a + 1] - dy * t, z - P[a + 2] - dz * t);
    return Math.abs(d - (P[a + 3] + (P[b + 3] - P[a + 3]) * t) / 2);
  };

  const V = positions.length / 3;
  const rows = new Int32Array(V).fill(-1);
  for (let v = 0; v < V; v++) {
    const type = vertexTypes[v];
    if (type === SWC_SOMA) continue;
    const x = positions[v * 3] + shift[0];
    const y = positions[v * 3 + 1] + shift[1];
    const z = positions[v * 3 + 2] + shift[2];
    const cx = cell(x, 0);
    const cy = cell(y, 1);
    const cz = cell(z, 2);
    let best = Infinity;
    let bestRow = -1;
    for (let ring = 0; ring <= RINGS && bestRow < 0; ring++) {
      for (let ix = cx - ring; ix <= cx + ring; ix++) {
        for (let iy = cy - ring; iy <= cy + ring; iy++) {
          for (let iz = cz - ring; iz <= cz + ring; iz++) {
            if (
              ring > 0 &&
              Math.max(Math.abs(ix - cx), Math.abs(iy - cy), Math.abs(iz - cz)) !== ring
            ) {
              continue;
            }
            for (const s of grid.get(key(ix, iy, iz)) ?? []) {
              if (S[segRow[s] * 3 + 1] !== type) continue;
              const d = away(s, x, y, z);
              if (d < best) {
                best = d;
                bestRow = segRow[s];
              }
            }
          }
        }
      }
    }
    rows[v] = bestRow;
  }
  return rows;
}
