import { tableFromIPC } from '@apache-arrow/es2015-esm';
import * as Comlink from 'comlink';

import { type ICells, splatCells } from '@/features/brain-atlas-viewer/load/cells';
import { unpackBrain, unpackCells } from '@/features/brain-atlas-viewer/load/pack';
import { buildSurface, place, placementOf } from '@/features/brain-atlas-viewer/load/surface';
import { readSurface, writeSurface } from '@/features/brain-atlas-viewer/load/surface-cache';
import { type IMeshTools, thinSurface } from '@/features/brain-atlas-viewer/load/thin';
import {
  type DracoModule,
  decodeGlb,
  EM_UNIT_UM,
} from '@/features/entities/em-cell-mesh/viewer/engine/decode';

import type { MeshoptDecoder } from 'meshoptimizer/decoder';
import type {
  IAtlasPresentation,
  IBrainPack,
  IBrainSurface,
  ICellVolume,
  IPlacedSurface,
  IPlacement,
  TVec3,
} from '@/features/brain-atlas-viewer/types';

const FALLBACK_COLOR: TVec3 = [255, 255, 255];

function rgb(hex: string): TVec3 {
  const value = Number.parseInt(hex.replace('#', ''), 16);
  return Number.isNaN(value)
    ? FALLBACK_COLOR
    : [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function readMesh(bytes: ArrayBuffer, draco: DracoModule) {
  const { mesh } = decodeGlb(new Uint8Array(bytes), draco);
  const { grid, centre, indices } = mesh;
  const positions = new Float32Array(mesh.positions.length);
  for (let i = 0; i < positions.length; i += 1) {
    const axis = i % 3;
    const around = grid ? grid.origin[axis] + grid.step * mesh.positions[i] : mesh.positions[i];
    positions[i] = (around + (centre?.[axis] ?? 0)) / EM_UNIT_UM;
  }
  return { positions, indices };
}

export function readCells(bytes: ArrayBuffer, colors: Record<string, string>): ICells {
  const table = tableFromIPC(new Uint8Array(bytes));
  const positions = new Float32Array(3 * table.numRows);
  ['x', 'y', 'z'].forEach((name, axis) => {
    const column = table.getChild(name)?.toArray() ?? [];
    for (let i = 0; i < column.length; i += 1) positions[3 * i + axis] = column[i];
  });
  const palette: TVec3[] = [];
  const places = new Map<string, number>();
  const cellColors = new Uint16Array(table.numRows);
  let row = 0;
  for (const chunk of table.getChild('region')?.data ?? []) {
    const names = chunk.dictionary;
    const byKey = Array.from({ length: names?.length ?? 0 }, (_, key) => {
      const color = colors[String(names?.get(key))] ?? '';
      const place = places.get(color) ?? palette.push(rgb(color)) - 1;
      places.set(color, place);
      return place;
    });
    for (let i = 0; i < chunk.length; i += 1) {
      cellColors[row] = byKey[chunk.values[i]] ?? 0;
      row += 1;
    }
  }
  if (palette.length === 0) palette.push(FALLBACK_COLOR);
  return { positions, colors: cellColors, palette };
}

const buffersOf = ({ positions, normals, indices }: IBrainSurface) => [
  positions.buffer,
  normals.buffer,
  indices.buffer,
];

const handOver = (placed: IPlacedSurface) => Comlink.transfer(placed, buffersOf(placed.surface));

async function unzip(bytes: ArrayBuffer): Promise<ArrayBuffer> {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}

export function createBrainApi(
  loadDraco: () => Promise<unknown>,
  loadTools: () => Promise<IMeshTools>,
  loadDecoder: () => Promise<typeof MeshoptDecoder>
) {
  let draco: Promise<unknown> | null = null;
  let tools: Promise<IMeshTools> | null = null;
  return {
    async brain(bytes: ArrayBuffer): Promise<IBrainPack> {
      const pack = unpackBrain(bytes, await loadDecoder());
      const surfaces = [pack.shell, ...pack.parts.map(({ surface }) => surface)];
      return Comlink.transfer(pack, surfaces.flatMap(buffersOf));
    },
    async packedCells(bytes: ArrayBuffer): Promise<ICellVolume> {
      const volume = unpackCells(await unzip(bytes));
      return Comlink.transfer(volume, [volume.data.buffer]);
    },
    async kept(key: string): Promise<IPlacedSurface | null> {
      const placed = await readSurface(key).catch(() => null);
      return placed && handOver(placed);
    },
    async surface(
      bytes: ArrayBuffer,
      presentation: IAtlasPresentation,
      placement: IPlacement | null,
      key: string | null
    ): Promise<IPlacedSurface> {
      draco ??= loadDraco();
      tools ??= loadTools();
      const { positions, indices } = readMesh(bytes, await draco);
      const placed = placement ?? placementOf(positions, presentation);
      const surface = thinSurface(
        buildSurface({ positions: place(positions, placed), indices }, presentation.smoothing),
        await tools
      );
      const made = { surface, placement: placed };
      if (key) await writeSurface(key, made).catch(() => {});
      return handOver(made);
    },
    cells(
      bytes: ArrayBuffer,
      colors: Record<string, string>,
      placement: IPlacement
    ): ICellVolume | null {
      const volume = splatCells(readCells(bytes, colors), placement);
      return volume && Comlink.transfer(volume, [volume.data.buffer]);
    },
  };
}

export type TBrainApi = ReturnType<typeof createBrainApi>;
