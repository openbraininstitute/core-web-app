// @vitest-environment jsdom
import chroma from 'chroma-js';
import * as THREE from 'three';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { CircuitMorphologyViewer } from '@/features/circuit-viewer/morphologies/engine/circuit-morphology-viewer';
import {
  type DetailStream,
  SEES_THROUGH,
} from '@/features/circuit-viewer/morphologies/engine/detail-stream';
import {
  BAND_PX,
  HALO_PX,
  HALOED_LEAST_PX,
  minRadius,
  OVER_OPACITIES,
  OVER_SIZES,
} from '@/features/circuit-viewer/morphologies/engine/electrodes';
import {
  CELL_MASK,
  HOLE,
  NO_CELL,
  TYPE_SHIFT,
} from '@/features/circuit-viewer/morphologies/engine/impostors';
import { BLOCK, roomFor } from '@/features/circuit-viewer/morphologies/engine/segment-arena';
import { NEON } from '@/features/circuit-viewer/morphologies/engine/spike-light';
import { HIDDEN_SHARE } from '@/features/circuit-viewer/morphologies/engine/voxels';
import { morphologiesExtent } from '@/features/circuit-viewer/morphologies/extent';
import {
  type MortonSorted,
  mortonSorted,
} from '@/features/circuit-viewer/morphologies/load/morton';
import { placeTrees } from '@/features/circuit-viewer/morphologies/load/place-trees';
import { treeOf } from '@/features/circuit-viewer/morphologies/load/tree';
import { pointAtOffset } from '@/features/circuit-viewer/morphologies/sections';
import { SectionType } from '@/features/circuit-viewer/section-type';
import { DEFAULT_NEURON_COLOR } from '@/features/scan-config/components/color-by/palette';

import { expectClose } from '../viewer-3d/orientation-utils';
import { arrivalOf } from './arrival';
import { PACKING } from './packed';

import type { ArenaDrawing } from '@/features/circuit-viewer/morphologies/engine/circuit-view';
import type { ImpostorUniforms } from '@/features/circuit-viewer/morphologies/engine/impostors';
import type { SomaCloudUniforms } from '@/features/circuit-viewer/morphologies/engine/soma-cloud';
import type {
  BoxRead,
  CellColors,
  CircuitMorphologyData,
  CircuitSomas,
  CullRead,
  ElectrodeGroup,
  IVoxelLayer,
  MorphologyChunks,
  TVoxelFrame,
} from '@/features/circuit-viewer/morphologies/types';
import type { Sections } from '@/features/scan-config/types';
import type { Look } from '@/features/viewer-3d/engine/looks';

const { FakeRenderer } = vi.hoisted(() => {
  /** Draws nothing; it keeps what it was made with and counts the frames asked of it. */
  class FakeRenderer {
    /** The pixel ratio the next renderer is made with. */
    static devicePixelRatio = 1;
    domElement = document.createElement('canvas');
    loop: (() => void) | null = null;
    pixelRatio = FakeRenderer.devicePixelRatio;
    render = vi.fn();
    compile = vi.fn();
    setRenderTarget = vi.fn();
    /** Answers with the pixels it was given to fill, all zeros unless a test draws in them. */
    readRenderTargetPixelsAsync = vi.fn(
      async (
        _target: unknown,
        _x: number,
        _y: number,
        _w: number,
        _h: number,
        pixels: Uint8Array
      ) => pixels
    );

    constructor(readonly parameters: WebGLContextAttributes) {}

    setAnimationLoop(loop: (() => void) | null): void {
      this.loop = loop;
    }

    getPixelRatio(): number {
      return this.pixelRatio;
    }

    setPixelRatio = vi.fn();
    /** No WebGL 2 context, which has frames go untimed. */
    getContext(): object {
      return {};
    }
    setClearColor(): void {}
    setSize(): void {}
    dispose(): void {}
    forceContextLoss(): void {}
  }
  return { FakeRenderer };
});

vi.mock('three', async (importOriginal) => ({
  ...(await importOriginal<typeof import('three')>()),
  WebGLRenderer: FakeRenderer,
}));

interface Internals {
  renderer: InstanceType<typeof FakeRenderer>;
  layer: { detailed: { stream: DetailStream } };
  tellCulled(read: CullRead): void;
  restOf(moving: boolean): number;
  dirty: boolean;
  beforeDraw(moving: boolean): void;
  drawsOpaqueSomas: boolean;
  cullsSomas: boolean;
  placeSomas(
    positions: Float32Array | null,
    pieces: readonly THREE.InstancedBufferGeometry[]
  ): void;
  viewSet(): void;
  measured(timing: Timing, ms: number): void;
  timing: Timing | null;
  motionNow(): unknown;
  aoMoving: boolean;
  chunks: THREE.Group;
  surfaces: THREE.Group;
  bounds: THREE.Box3;
  look: Look;
  uniforms: ImpostorUniforms;
  materials: {
    segment: THREE.Material[];
    soma: THREE.ShaderMaterial[];
    cloud: THREE.ShaderMaterial;
    wholeCloud: THREE.ShaderMaterial;
    ids: {
      segment: THREE.ShaderMaterial[];
      soma: THREE.ShaderMaterial[];
      cloud: THREE.ShaderMaterial;
    };
    electrode: THREE.ShaderMaterial;
    synapse: THREE.ShaderMaterial;
    marker: THREE.ShaderMaterial;
  };
  cloud: {
    somas: CircuitSomas;
    pieces: { pyramids: Quads; flat: Quads; small: boolean; ids: Quads; reach: number }[];
    whole: Quads | null;
    shown: boolean;
  } | null;
  cloudUniforms: SomaCloudUniforms;
  ids: THREE.Scene;
  idTarget: THREE.WebGLRenderTarget | null;
  controls: { target: THREE.Vector3 };
  centre: [number, number, number];
  camera: THREE.Camera;
  scene: THREE.Scene;
  electrodes: Quads | null;
  pixelRatio: number;
  spots: THREE.Scene;
  spotUniforms: { uSegments: { value: number } };
  markerUniforms: { uRadius: { value: number } };
  markerDots: Quads | null;
  baseUpTo: number;
  arenaDrawing(): ArenaDrawing | null;
  refitArena(): boolean;
}

type Quads = THREE.Mesh<THREE.InstancedBufferGeometry>;
type Timing = { kind: 'moving' | 'still'; motion: unknown };

/** The tier telling what a frame drawn as `kind` cost, under the motion of what is drawn now. */
const measure = (inner: Internals, kind: Timing['kind'], ms: number) =>
  inner.measured({ kind, motion: inner.motionNow() }, ms);

let viewers: CircuitMorphologyViewer[] = [];

/** A viewer on a screen of `pixelRatio`. */
function make(pixelRatio = 1): {
  viewer: CircuitMorphologyViewer;
  inner: Internals;
  host: HTMLElement;
} {
  const host = document.body.appendChild(document.createElement('div'));
  Object.defineProperties(host, { clientWidth: { value: 400 }, clientHeight: { value: 300 } });
  FakeRenderer.devicePixelRatio = pixelRatio;
  const viewer = new CircuitMorphologyViewer(host);
  viewers.push(viewer);
  return { viewer, inner: viewer as unknown as Internals, host };
}

/** Two segments of cells 0 and 2, and three cells, the second with no position. */
function circuit(): CircuitMorphologyData {
  return {
    segments: Float32Array.of(0, 0, 0, 1, 10, 0, 0, 1, 10, 20, 0, 4, 10, 30, 0, 0.5),
    segmentCells: Uint32Array.of(0, 2),
    segmentTypes: Uint8Array.of(3, 2),
    somas: Float32Array.of(0, 0, 0, 5, NaN, NaN, NaN, 0, 10, 20, 0, 4),
    populations: [{ name: 'neurons', cells: 3 }],
    centre: [100, 200, 300],
    bounds: { min: [-5, -5, -5], max: [15, 30, 5] },
  };
}

const segmentsOf = (inner: Internals) => inner.chunks.children[0] as Quads;
const somasOf = (inner: Internals) =>
  inner.surfaces.children.find(
    (o) => o instanceof THREE.Mesh && o.material === inner.materials.soma[0]
  ) as Quads;
/** The cloud's first piece, which holds the few somas of these tests whole. */
const pieceOf = (inner: Internals) =>
  inner.cloud?.pieces[0] as NonNullable<Internals['cloud']>['pieces'][number];
const texel = (inner: Internals, cell: number) => {
  const { data } = (inner.uniforms.uCells.value as THREE.DataTexture).image;
  return [...(data as Uint8Array).subarray(4 * cell, 4 * cell + 4)];
};
const rgb = (hex: string) => chroma(hex).rgb();
const rounded = (values: ArrayLike<number>) =>
  Array.from(values, (value) => Math.round(value * 1000) / 1000);
/** A colour as the shaders take it as it is, in sRGB from 0 to 1. */
const sRGB = (hex: string) => rounded(rgb(hex).map((c) => c / 255));

const SECTIONS = {
  soma: '#aaaaaa',
  axon: '#3399ff',
  apicalDendrite: '#bb22ff',
  basalDendrite: '#ff5555',
  unknown: '#ff8800',
};

/** Array A's two contacts and array B's one, in the circuit's frame: around the centre of `circuit()`. */
function arrays(): ElectrodeGroup[] {
  return [
    { id: 'A', color: '#1b6ef3', coordinates: Float32Array.of(110, 220, 300, 100, 200, 300) },
    { id: 'B', color: '#12a150', coordinates: Float32Array.of(95, 190, 300) },
  ];
}
const contactsOf = (inner: Internals) => inner.electrodes?.geometry.getAttribute('aContact').array;
const looksOf = (inner: Internals) => inner.electrodes?.geometry.getAttribute('aLook').array;
/** A point of the circuit as the view has it, the centre of `circuit()` taken off. */
const centred = (point: ArrayLike<number>) =>
  new THREE.Vector3(point[0] - 100, point[1] - 200, point[2] - 300);
/** Where the view draws a point of the circuit, in CSS pixels of its 400 by 300. */
function drawnAt(inner: Internals, point: [number, number, number]): [number, number] {
  inner.camera.updateMatrixWorld();
  const ndc = centred(point).project(inner.camera);
  return [((ndc.x + 1) / 2) * 400, ((1 - ndc.y) / 2) * 300];
}
/** The frames drawn by letting the loop turn once, if it is on. */
function frames(inner: Internals): number {
  inner.renderer.render.mockClear();
  inner.renderer.loop?.();
  return inner.renderer.render.mock.calls.length;
}

beforeAll(() => {
  // The matcaps are drawn on a 2D canvas, which jsdom lacks; a stub is enough to build them.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    createRadialGradient: () => ({ addColorStop() {} }),
    fillRect() {},
  } as unknown as CanvasRenderingContext2D);
});

afterEach(() => {
  for (const v of viewers) v.dispose();
  viewers = [];
  document.body.replaceChildren();
});

afterAll(() => {
  vi.restoreAllMocks();
});

describe('the circuit morphology viewer', () => {
  it('draws straight to an antialiased canvas, on the faster GPU where there are two', () => {
    const { inner } = make();
    expect(inner.renderer.parameters).toMatchObject({
      antialias: true,
      depth: true,
      powerPreference: 'high-performance',
    });
  });

  it('draws in the Studio look', () => {
    const { inner } = make();
    expect(inner.look.id).toBe('studio');
  });

  it("has the circuit viewer's flat background of the theme in place of Studio's gradient", () => {
    const { viewer, host } = make();
    const light = 'linear-gradient(rgb(228, 231, 237), rgb(228, 231, 237))';
    const black = 'linear-gradient(rgb(0, 0, 0), rgb(0, 0, 0))';
    expect(host.style.background).toBe(light);
    viewer.setDark(true);
    expect(host.style.background).toBe(black);
    viewer.setDark(false);
    expect(host.style.background).toBe(light);
  });

  it('takes a snapshot of a frame drawn for it, over the background of the theme', () => {
    const { viewer, inner } = make();
    viewer.setData(circuit());
    viewer.setDark(true);
    frames(inner);
    const frame = inner.renderer.domElement;
    frame.width = 800;
    frame.height = 600;
    const steps: string[] = [];
    const context = {
      fillStyle: '',
      fillRect: (...box: number[]) => steps.push(`fill ${context.fillStyle} ${box.join(' ')}`),
      drawImage: (source: unknown, ...at: number[]) =>
        steps.push(`copy ${source === frame ? 'frame' : 'other'} ${at.join(' ')}`),
    };
    vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValueOnce(
      context as unknown as CanvasRenderingContext2D
    );
    inner.renderer.render.mockImplementation(() => steps.push('draw'));

    const shot = viewer.snapshot();

    expect(shot).toBeInstanceOf(HTMLCanvasElement);
    expect([shot?.width, shot?.height]).toEqual([800, 600]);
    expect(steps).toEqual(['draw', 'fill #000000 0 0 800 600', 'copy frame 0 0']);
  });

  it('has no snapshot where the browser gives no 2D canvas', () => {
    const { viewer, inner } = make();
    vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValueOnce(null);

    expect(viewer.snapshot()).toBeNull();
    expect(inner.renderer.render).not.toHaveBeenCalled();
  });

  it("draws a quad a segment in the look's material, from the reader's arrays as they are", () => {
    const { viewer, inner } = make();
    const data = circuit();
    viewer.setData(data);
    const segments = segmentsOf(inner);
    expect(segments.material).toBe(inner.look.material);
    expect(inner.look.material.customProgramCacheKey()).toContain('impostor-segment');
    expect(segments.frustumCulled).toBe(false);
    const { geometry } = segments;
    expect(geometry.instanceCount).toBe(2);
    expect(geometry.index?.count).toBe(6);
    const a = geometry.getAttribute('aA') as THREE.InterleavedBufferAttribute;
    const b = geometry.getAttribute('aB') as THREE.InterleavedBufferAttribute;
    expect(a.data).toBeInstanceOf(THREE.InstancedInterleavedBuffer);
    expect(a.data.array).toBe(data.segments);
    expect(b.data).toBe(a.data);
    expect([a.data.stride, a.itemSize, a.offset, b.itemSize, b.offset]).toEqual([8, 4, 0, 4, 4]);
    const cell = geometry.getAttribute('aCell') as THREE.InstancedBufferAttribute;
    expect(cell).toBeInstanceOf(THREE.InstancedBufferAttribute);
    // Each segment's cell, and its type in the top byte.
    expect(Array.from(cell.array)).toEqual([0 + 3 * 2 ** 24, 2 + 2 * 2 ** 24]);
    expect(geometry.getAttribute('aType')).toBeUndefined();
    // Kept once uploaded, for three to upload again after a lost context.
    const words = cell.array;
    a.data.onUploadCallback();
    cell.onUploadCallback();
    expect(a.data.array).toBe(data.segments);
    expect(cell.array).toBe(words);
  });

  it("draws a quad a soma that has a position, in a copy of the look's material", () => {
    const { viewer, inner } = make();
    viewer.setData(circuit());
    const somas = somasOf(inner);
    expect(inner.materials.soma).toHaveLength(1);
    expect(somas.material).toBe(inner.materials.soma[0]);
    expect(somas.material).not.toBe(inner.look.material);
    expect(inner.materials.soma[0].customProgramCacheKey()).toContain('impostor-soma');
    expect(somas.geometry.instanceCount).toBe(2);
    expect([...somas.geometry.getAttribute('aSoma').array]).toEqual([0, 0, 0, 5, 10, 20, 0, 4]);
    expect([...somas.geometry.getAttribute('aCell').array]).toEqual([0, 2]);
  });

  it("frames the view on the data's bounds", () => {
    const { viewer, inner } = make();
    const reset = vi.spyOn(viewer, 'resetView');
    viewer.setData(circuit());
    expect(reset).toHaveBeenCalledTimes(1);
    expect(inner.bounds.min.toArray()).toEqual([-5, -5, -5]);
    expect(inner.bounds.max.toArray()).toEqual([15, 30, 5]);
    expect(frames(inner)).toBe(1);
  });

  it('hands the shaders a texel a cell, in the default colour until the cells are coloured', () => {
    const { viewer, inner } = make();
    viewer.setData(circuit());
    expect((inner.uniforms.uCells.value as THREE.DataTexture).image.width).toBe(2048);
    for (const cell of [0, 1, 2]) {
      expect(texel(inner, cell)).toEqual([...rgb(DEFAULT_NEURON_COLOR), 255]);
    }

    frames(inner);
    viewer.setCellColors({ palette: ['#ff0000', false], columnByCell: Uint16Array.of(0, 1, 1) });
    expect(texel(inner, 0)).toEqual([255, 0, 0, 255]);
    expect(texel(inner, 2)[3]).toBe(0);
    expect(frames(inner)).toBe(1);

    viewer.setCellColors(null);
    frames(inner);
    viewer.setDefaultColor('#8899aa');
    for (const cell of [0, 1, 2]) expect(texel(inner, cell)).toEqual([...rgb('#8899aa'), 255]);
    expect(frames(inner)).toBe(1);

    viewer.setDefaultColor('#8899aa');
    expect(frames(inner)).toBe(0);
  });

  it('hands the shaders the section colours a cell is painted in, a step short of opaque', () => {
    const { viewer, inner } = make();
    viewer.setData(circuit());
    viewer.setCellColors({
      palette: [{ ...SECTIONS, soma: '#ff0000' }],
      columnByCell: Uint16Array.of(0, 0, 0),
    });
    expect(texel(inner, 0)).toEqual([255, 0, 0, 254]);
    const [unknown, soma, axon] = inner.uniforms.uSectionColours.value;
    expect([unknown, soma, axon].map((colour) => `#${colour.getHexString()}`)).toEqual([
      SECTIONS.unknown,
      '#ff0000',
      SECTIONS.axon,
    ]);
  });

  it('paints the data that comes after the colours with them', () => {
    const { viewer, inner } = make();
    viewer.setDefaultColor('#8899aa');
    viewer.setCellColors({ palette: [null, '#00ff00'], columnByCell: Uint16Array.of(0, 1, 1) });
    viewer.setData(circuit());
    expect(texel(inner, 0)).toEqual([...rgb('#8899aa'), 255]);
    expect(texel(inner, 1)).toEqual([0, 255, 0, 255]);
  });

  it('draws one cell highlighted, in a colour as far from the background as no palette goes', () => {
    const { viewer, inner } = make();
    viewer.setData(circuit());
    const { uHighlighted, uHighlight } = inner.uniforms;
    expect(uHighlighted.value).toBe(NO_CELL);
    expect(uHighlight.value.getHexString()).toBe('1a1a1a');

    frames(inner);
    viewer.setHighlight(2);
    expect(uHighlighted.value).toBe(2);
    expect(frames(inner)).toBe(1);
    // Told of the same cell again, as a pointer that rests on it does, it draws nothing.
    viewer.setHighlight(2);
    expect(frames(inner)).toBe(0);

    viewer.setDark(true);
    expect(uHighlight.value.getHexString()).toBe('ffffff');
    expect(frames(inner)).toBe(1);

    viewer.setHighlight(null);
    expect(uHighlighted.value).toBe(NO_CELL);
    expect(frames(inner)).toBe(1);
  });

  it('leaves the axons out where told, drawn and picked alike, and draws them again', () => {
    const { viewer, inner } = make();
    viewer.setData(circuit());
    const { uHidden } = inner.uniforms;
    expect(uHidden.value).toBe(HOLE);
    expect(inner.materials.ids.segment[0].uniforms.uHidden).toBe(uHidden);

    frames(inner);
    viewer.setAxons(false);
    expect(uHidden.value).toBe(2);
    expect(frames(inner)).toBe(1);
    viewer.setAxons(false);
    expect(frames(inner)).toBe(0);

    viewer.setAxons(true);
    expect(uHidden.value).toBe(HOLE);
    expect(frames(inner)).toBe(1);
  });

  it('highlights no cell of the data that comes next, whose cells are others', () => {
    const { viewer, inner } = make();
    viewer.setData(circuit());
    viewer.setHighlight(2);
    viewer.setData(circuit());
    expect(inner.uniforms.uHighlighted.value).toBe(NO_CELL);
  });

  it('disposes the quads let go of once the next of their material go, which keep the programs till then', () => {
    const { viewer, inner } = make();
    const watched = () =>
      [segmentsOf(inner), somasOf(inner), ...(inner.ids.children as Quads[])].map((quads) => {
        const disposed = vi.fn();
        quads.addEventListener('dispose', disposed);
        return disposed;
      });
    viewer.setData(circuit());
    const first = watched();
    viewer.setData(circuit());
    const second = watched();
    for (const disposed of [...first, ...second]) expect(disposed).not.toHaveBeenCalled();
    viewer.setData(null);
    for (const disposed of first) expect(disposed).toHaveBeenCalledTimes(1);
    for (const disposed of second) expect(disposed).not.toHaveBeenCalled();
  });

  it("has the same quads in their cells' numbers, in a scene that no frame draws", () => {
    const { viewer, inner } = make();
    const steps: string[] = [];
    inner.renderer.setRenderTarget.mockImplementation((target: THREE.WebGLRenderTarget | null) =>
      steps.push(target ? `into ${target.width}x${target.height}` : 'back to the canvas')
    );
    inner.renderer.compile.mockImplementation(() => steps.push('build'));
    viewer.setData(circuit());
    const [segments, somas] = inner.ids.children as Quads[];
    expect(inner.ids.children).toHaveLength(2);
    expect(inner.ids.parent).toBeNull();
    expect(segments.geometry).toBe(segmentsOf(inner).geometry);
    expect(inner.materials.ids.segment).toEqual([segments.material]);
    expect(somas.geometry).toBe(somasOf(inner).geometry);
    expect(inner.materials.ids.soma).toEqual([somas.material]);
    for (const quads of [segments, somas]) expect(quads.frustumCulled).toBe(false);
    expect(inner.materials.ids.soma[0].uniforms.uCells).toBe(inner.uniforms.uCells);
    // Built with the data, ahead of the first pick, for the target a pick draws into.
    expect(inner.renderer.compile).toHaveBeenCalledExactlyOnceWith(inner.ids, inner.camera);
    expect(steps).toEqual(['into 9x9', 'build', 'back to the canvas']);

    viewer.setData(null);
    expect(inner.ids.children).toHaveLength(0);
  });

  it('picks the cell drawn at a point from the device pixels within 4 CSS pixels of it, drawn in numbers for it', async () => {
    const { viewer, inner } = make(2);
    const { renderer } = inner;
    renderer.domElement.width = 800;
    renderer.domElement.height = 600;
    viewer.setData(circuit());
    const steps: string[] = [];
    renderer.setRenderTarget.mockImplementation((target: THREE.WebGLRenderTarget | null) =>
      steps.push(
        target
          ? `into ${target.width}x${target.height}, the view at ${target.viewport.toArray()}`
          : 'back to the canvas'
      )
    );
    renderer.render.mockImplementation((scene: THREE.Scene, camera: THREE.PerspectiveCamera) => {
      const view = camera.view?.enabled ? camera.view : null;
      const shown = view && [view.fullWidth, view.fullHeight, view.offsetX, view.offsetY];
      steps.push(`${scene === inner.ids ? 'draw the numbers' : 'draw the scene'}, in ${shown}`);
    });
    renderer.readRenderTargetPixelsAsync.mockImplementation(async (_target, x, y, w, h, pixels) => {
      steps.push(`read ${[x, y, w, h]}`);
      // Cell 2, in the middle pixel of 17 by 17.
      new DataView(pixels.buffer).setUint32(4 * (8 * 17 + 8), 3, true);
      return pixels;
    });
    // 100.4 CSS pixels across is device pixel 200, and 50 down is 100: the window's corner 8 short of each.
    await expect(viewer.pick(100.4, 50)).resolves.toBe(2);

    expect(steps).toEqual([
      'into 17x17, the view at 0,0,17,17',
      'draw the numbers, in 800,600,192,92',
      'back to the canvas',
      'read 0,0,17,17',
    ]);
    expect((inner.camera as THREE.PerspectiveCamera).view?.enabled).toBe(false);
  });

  it.each([
    // 1 CSS pixel from the left: the window's first 6 columns are past the view.
    ['left', 1, 50, [8, 5], [8, 12]],
    // 1 CSS pixel from the top: its first 6 rows are, read from WebGL bottom row first.
    ['top', 100.4, 1, [16 - 5, 8], [16 - 12, 8]],
  ])('picks no cell drawn past the view at its %s edge', async (_, x, y, past, within) => {
    const { viewer, inner } = make(2);
    inner.renderer.domElement.width = 800;
    inner.renderer.domElement.height = 600;
    viewer.setData(circuit());
    inner.renderer.readRenderTargetPixelsAsync.mockImplementation(
      async (_target, _x, _y, _w, _h, pixels: Uint8Array) => {
        const view = new DataView(pixels.buffer);
        // Cell 5, 3 pixels from the middle, and cell 3, 4 from it.
        view.setUint32(4 * (past[0] * 17 + past[1]), 6, true);
        view.setUint32(4 * (within[0] * 17 + within[1]), 4, true);
        return pixels;
      }
    );
    await expect(viewer.pick(x, y)).resolves.toBe(3);
  });

  it('picks with the camera where it is, drawn there yet or not', async () => {
    const { viewer, inner } = make();
    viewer.setData(circuit());
    frames(inner);
    inner.camera.position.x += 7;
    expect(inner.camera.matrixWorld.elements[12]).not.toBe(inner.camera.position.x);
    let drawnWith = Number.NaN;
    inner.renderer.render.mockImplementation((_scene: unknown, camera: THREE.Camera) => {
      drawnWith = camera.matrixWorld.elements[12];
    });

    await viewer.pick(10, 10);

    expect(drawnWith).toBe(inner.camera.position.x);
  });

  it('finds no cell where none is drawn, nor without data, which it draws nothing for', async () => {
    const { viewer, inner } = make();
    await expect(viewer.pick(10, 10)).resolves.toBeNull();
    expect(inner.renderer.render).not.toHaveBeenCalled();

    viewer.setData(circuit());
    await expect(viewer.pick(10, 10)).resolves.toBeNull();
    expect(inner.renderer.readRenderTargetPixelsAsync).toHaveBeenCalledTimes(1);
  });

  it('finds no cell once other data is shown, nor when the pixels cannot be read', async () => {
    const { viewer, inner } = make();
    viewer.setData(circuit());
    const read = inner.renderer.readRenderTargetPixelsAsync;
    const drawn = async (...args: Parameters<typeof read>) => {
      const pixels = args[5];
      pixels[4 * 40] = 1;
      return pixels;
    };
    read.mockImplementationOnce(drawn);
    await expect(viewer.pick(10, 10)).resolves.toBe(0);
    expect(inner.idTarget?.width).toBe(9);

    read.mockImplementationOnce(drawn);
    const late = viewer.pick(10, 10);
    viewer.setData(circuit());
    await expect(late).resolves.toBeNull();

    read.mockRejectedValueOnce(new Error('context lost'));
    await expect(viewer.pick(10, 10)).resolves.toBeNull();
  });

  it('draws electrodes after the cells and over them, centred as the data is, in their colours as given', () => {
    const { viewer, inner } = make();
    viewer.setData(circuit());
    viewer.setElectrodes(arrays(), null);

    const mesh = inner.electrodes as Quads;
    expect(mesh.parent).toBe(inner.scene);
    expect(mesh.renderOrder).toBe(1);
    expect(mesh.frustumCulled).toBe(false);
    expect(mesh.material).toBe(inner.materials.electrode);
    expect(inner.materials.electrode.depthTest).toBe(false);
    expect(inner.materials.electrode.depthWrite).toBe(false);
    expect(mesh.geometry.instanceCount).toBe(3);
    expect(rounded(contactsOf(inner) ?? [])).toEqual([10, 20, 0, 0, 0, 0, -5, -10, 0]);
    // In sRGB as the host has them, which the shader writes as they are.
    expect(rounded(looksOf(inner) ?? [])).toEqual([
      ...sRGB('#1b6ef3'),
      1,
      ...sRGB('#1b6ef3'),
      1,
      ...sRGB('#12a150'),
      1,
    ]);
  });

  it('draws contacts among somas solid where nothing is nearer, faint where something is, and the rest over them', () => {
    const { viewer, inner } = make();
    viewer.setSomas(somas());
    const [a, b] = arrays();
    frames(inner);
    viewer.setElectrodes([{ ...a, among: true }, b], null);
    expect(frames(inner)).toBe(1);

    expect(inner.electrodes?.geometry.instanceCount).toBe(1);
    const solid = inner.scene.getObjectByName('contacts among the cells') as Quads;
    const faint = inner.scene.getObjectByName('hidden contacts') as Quads;
    for (const mesh of [solid, faint]) {
      expect(mesh.geometry.instanceCount).toBe(2);
      expect(rounded(mesh.geometry.getAttribute('aContact').array)).toEqual(
        rounded([110, 220, 300, 100, 200, 300].map((v, i) => v - inner.centre[i % 3]))
      );
    }
    // After the cells, the hidden parts first, and under what is over everything.
    expect(faint.renderOrder).toBeLessThan(solid.renderOrder);
    expect(solid.renderOrder).toBeLessThan(inner.electrodes?.renderOrder ?? 0);

    const solidMaterial = solid.material as THREE.ShaderMaterial;
    expect(solidMaterial.depthFunc).toBe(THREE.LessEqualDepth);
    expect([solidMaterial.depthTest, solidMaterial.depthWrite]).toEqual([true, true]);
    expect(solidMaterial.uniforms.uRing.value).toBeGreaterThan(0);
    expect(solidMaterial.uniforms.uOpacities.value.toArray()).toEqual([1, 1]);
    expect(solidMaterial.uniforms.uSizes.value.toArray()).toEqual([1, 1]);

    const faintMaterial = faint.material as THREE.ShaderMaterial;
    expect(faintMaterial.depthFunc).toBe(THREE.GreaterDepth);
    expect([faintMaterial.depthTest, faintMaterial.depthWrite]).toEqual([true, false]);
    expect(faintMaterial.blending).toBe(THREE.CustomBlending);
    expect(faintMaterial.uniforms.uRing.value).toBe(0);
    // Both passes place a contact at the same depth, so that each of its pixels gets one of them.
    expect(faintMaterial.uniforms.uLift.value).toBe(solidMaterial.uniforms.uLift.value);
    // Round the middle of the contacts among the cells, from one side to the other seen face on.
    const fade = faintMaterial.uniforms.uFade.value;
    expect([fade.x, fade.y, fade.z]).toEqual([105, 210, 300].map((v, i) => v - inner.centre[i]));
    expect(fade.w).toBeCloseTo(Math.hypot(5, 10) / Math.sqrt(3));
    // A halo where it is solid, none where it is hidden, at one size so that a contact part hidden stays one disc.
    expect(solidMaterial.uniforms.uHalo.value).toBe(HALO_PX * inner.pixelRatio);
    expect(faintMaterial.uniforms.uHalo.value).toBe(0);
    expect(solidMaterial.uniforms.uMinRadius.value).toBe(HALOED_LEAST_PX * inner.pixelRatio);
    expect(faintMaterial.uniforms.uMinRadius.value).toBe(solidMaterial.uniforms.uMinRadius.value);
    // What is over everything keeps its own look unless it asks.
    expect(inner.materials.electrode.uniforms.uHalo.value).toBe(0);
    expect(inner.scene.getObjectByName('contacts over morphologies')).toBeUndefined();
  });

  describe('contacts among the cells where those are morphologies', () => {
    const groups = (): ElectrodeGroup[] => {
      const [a, b] = arrays();
      return [
        { ...a, among: true },
        { ...b, halo: true },
      ];
    };
    const named = (inner: Internals, name: string) => inner.scene.getObjectByName(name) as Quads;
    const shown = (inner: Internals, name: string) => named(inner, name)?.visible === true;

    it('draws them in front of it all with a halo, larger and more opaque on the near side', () => {
      const { viewer, inner } = make();
      viewer.setData(circuit());
      viewer.setElectrodes(groups(), null);

      const over = named(inner, 'contacts over morphologies');
      expect(over.geometry.instanceCount).toBe(2);
      expect(rounded(over.geometry.getAttribute('aContact').array)).toEqual([10, 20, 0, 0, 0, 0]);
      expect(over.renderOrder).toBeLessThan(inner.electrodes?.renderOrder ?? 0);
      expect(shown(inner, 'hidden contacts')).toBe(false);
      expect(shown(inner, 'contacts among the cells')).toBe(false);

      const material = over.material as THREE.ShaderMaterial;
      expect(material.depthFunc).toBe(THREE.LessEqualDepth);
      expect([material.depthTest, material.depthWrite]).toEqual([true, true]);
      expect(material.blending).toBe(THREE.CustomBlending);
      expect(material.uniforms.uFront.value).toBe(1);
      expect(material.uniforms.uRing.value).toBeGreaterThan(0);
      expect(material.uniforms.uHalo.value).toBe(HALO_PX * inner.pixelRatio);
      expect(material.uniforms.uMinRadius.value).toBe(HALOED_LEAST_PX * inner.pixelRatio);
      expect(material.uniforms.uFade.value.w).toBeGreaterThan(0);
      expect(material.uniforms.uSizes.value.toArray()).toEqual(OVER_SIZES);
      expect(material.uniforms.uOpacities.value.toArray()).toEqual(OVER_OPACITIES);
    });

    it('gives a halo to a contact over everything that asks for one, and no other', () => {
      const { viewer, inner } = make();
      viewer.setData(circuit());
      viewer.setElectrodes(groups(), null);
      expect(inner.materials.electrode.uniforms.uHalo.value).toBe(HALO_PX * inner.pixelRatio);
      expect(inner.materials.electrode.uniforms.uOpacities.value.toArray()).toEqual([1, 1]);

      viewer.setElectrodes(arrays(), null);
      expect(inner.materials.electrode.uniforms.uHalo.value).toBe(0);
      expect(inner.materials.electrode.uniforms.uMinRadius.value).toBe(minRadius(0));
    });

    it('keeps the least radius of a contact with a halo as its radius changes, over somas and morphologies alike', () => {
      const { viewer, inner } = make();
      viewer.setSomas(somas());
      viewer.setElectrodes(groups(), null);
      viewer.setData(circuit());
      viewer.setElectrodeRadius(5);
      const least = HALOED_LEAST_PX * inner.pixelRatio;
      expect(inner.materials.electrode.uniforms.uMinRadius.value).toBe(least);

      viewer.setData(null);
      expect(inner.materials.electrode.uniforms.uMinRadius.value).toBe(least);
    });

    it('changes over as morphologies replace the somas and as the somas come back', () => {
      const { viewer, inner } = make();
      viewer.setSomas(somas());
      viewer.setElectrodes(groups(), null);
      expect(shown(inner, 'contacts among the cells')).toBe(true);
      const hidden = named(inner, 'hidden contacts').material as THREE.ShaderMaterial;
      expect(hidden.uniforms.uHalo.value).toBe(0);

      frames(inner);
      viewer.setData(circuit());
      expect(frames(inner)).toBeGreaterThan(0);
      expect(shown(inner, 'contacts over morphologies')).toBe(true);
      expect(shown(inner, 'contacts among the cells')).toBe(false);
      expect(hidden.uniforms.uHalo.value).toBeGreaterThan(0);

      viewer.setData(null);
      expect(shown(inner, 'contacts over morphologies')).toBe(false);
      expect(shown(inner, 'contacts among the cells')).toBe(true);
      expect(hidden.uniforms.uHalo.value).toBe(0);
    });
  });

  describe('boxes among the cells', () => {
    const layer = (boxes: number): IVoxelLayer => ({
      centres: new Float32Array(3 * boxes).fill(100),
      sizes: new Float32Array(3 * boxes).fill(10),
      looks: new Float32Array(4 * boxes).fill(0.5),
      lattice: {
        axes: [0, 1, 2],
        planes: Uint32Array.of(0, boxes),
        rows: Uint32Array.from({ length: boxes + 1 }, (_, i) => i),
      },
    });
    const hiddenOf = (inner: Internals) => inner.scene.getObjectByName('hidden voxels') as Quads;
    const boxesOf = (inner: Internals) => inner.scene.getObjectByName('voxels') as Quads;

    it('draws them whole where nothing is nearer, fainter first where something is, in one order', () => {
      const { viewer, inner } = make();
      viewer.setData(circuit());
      viewer.setVoxels(layer(2));

      const whole = boxesOf(inner);
      const hidden = hiddenOf(inner);
      expect(hidden.renderOrder).toBeLessThan(whole.renderOrder);
      expect(hidden.geometry).toBe(whole.geometry);

      const wholeMaterial = whole.material as THREE.ShaderMaterial;
      expect(wholeMaterial.depthFunc).toBe(THREE.LessEqualDepth);
      expect([wholeMaterial.depthTest, wholeMaterial.depthWrite]).toEqual([true, false]);
      expect(wholeMaterial.uniforms.uShare.value).toBe(1);

      const hiddenMaterial = hidden.material as THREE.ShaderMaterial;
      expect(hiddenMaterial.depthFunc).toBe(THREE.GreaterDepth);
      expect([hiddenMaterial.depthTest, hiddenMaterial.depthWrite]).toEqual([true, false]);
      expect(hiddenMaterial.blending).toBe(THREE.CustomBlending);
      expect(hiddenMaterial.uniforms.uShare.value).toBe(HIDDEN_SHARE);
    });

    it('follows the boxes into a larger mesh, and turns with them', () => {
      const { viewer, inner } = make();
      viewer.setData(circuit());
      viewer.setVoxels(layer(1));
      const frame: TVoxelFrame = [
        [0, 1, 0],
        [-1, 0, 0],
        [0, 0, 1],
      ];
      viewer.setVoxels({ ...layer(3), frame });

      expect(hiddenOf(inner).geometry).toBe(boxesOf(inner).geometry);
      expect(hiddenOf(inner).geometry.instanceCount).toBe(3);
      expect(hiddenOf(inner).quaternion.equals(boxesOf(inner).quaternion)).toBe(true);
      expect(hiddenOf(inner).quaternion.w).not.toBe(1);
    });

    it('stops with them', () => {
      const { viewer, inner } = make();
      viewer.setData(circuit());
      viewer.setVoxels(layer(1));
      const hidden = hiddenOf(inner);

      viewer.setVoxels(null);
      expect([boxesOf(inner).visible, hidden.visible]).toEqual([false, false]);
    });
  });

  it('leaves the passes among the cells undrawn for a host that asks for none', () => {
    const { viewer, inner } = make();
    viewer.setData(circuit());
    viewer.setElectrodes(arrays(), null);
    expect(inner.scene.getObjectByName('contacts among the cells')).toBeUndefined();
    expect(inner.scene.getObjectByName('hidden contacts')).toBeUndefined();
    expect(inner.materials.electrode.uniforms.uOpacities.value.toArray()).toEqual([1, 1]);
  });

  it('draws synapses after the cells and among them, behind what is nearer, centred as the data is', () => {
    const { viewer, inner } = make();
    viewer.setData(circuit());
    const groups = [
      { color: '#ff0000', coordinates: Float32Array.of(110, 220, 300, 100, 200, 300) },
      { color: '#0000ff', coordinates: [95, 190, 300] },
    ];
    frames(inner);
    viewer.setSynapses(groups);
    expect(frames(inner)).toBe(1);

    const mesh = inner.scene.getObjectByName('synapses') as Quads;
    expect(mesh.renderOrder).toBe(0.5);
    const material = mesh.material as THREE.ShaderMaterial;
    expect([material.depthTest, material.depthWrite]).toEqual([true, false]);
    // No ring, and brought towards the eye by its radius, to sit on its surface.
    expect([material.uniforms.uRing.value, material.uniforms.uLift.value]).toEqual([0, 1]);
    expect([material.uniforms.uRadius.value, material.uniforms.uMinRadius.value]).toEqual([0.5, 2]);
    expect(mesh.geometry.instanceCount).toBe(3);
    expect(rounded(mesh.geometry.getAttribute('aContact').array)).toEqual([
      10, 20, 0, 0, 0, 0, -5, -10, 0,
    ]);
    expect(rounded(mesh.geometry.getAttribute('aLook').array)).toEqual([
      ...[1, 0, 0, 1],
      ...[1, 0, 0, 1],
      ...[0, 0, 1, 1],
    ]);

    viewer.setSynapses(groups);
    expect(frames(inner)).toBe(0);
    viewer.setSynapses([]);
    expect(mesh.visible).toBe(false);
    expect(inner.materials.electrode.uniforms.uLift.value).toBe(0);
  });

  it('draws the highlighted array half again as large, and nearer white', () => {
    const { viewer, inner } = make();
    viewer.setData(circuit());
    viewer.setElectrodes(arrays(), 'B');

    const looks = rounded(looksOf(inner) ?? []);
    const plain = [...sRGB('#1b6ef3'), 1];
    const lighter = rounded(rgb('#12a150').map((c) => c / 255 + (1 - c / 255) * 0.55));
    expect(looks).toEqual([...plain, ...plain, ...lighter, 1.55]);
  });

  it('draws a band round the contacts of a group that has one, in its colour, and none round the rest', () => {
    const { viewer, inner } = make();
    viewer.setData(circuit());
    const [a, b] = arrays();
    viewer.setElectrodes([a, { ...b, band: '#ff0000' }], null);

    const bands = rounded(inner.electrodes?.geometry.getAttribute('aBand').array ?? []);
    expect(bands).toEqual([...[0, 0, 0, 0], ...[0, 0, 0, 0], ...[1, 0, 0, 1]]);
    expect(rounded(looksOf(inner) ?? []).slice(8)).toEqual([...sRGB('#12a150'), 1]);
    const material = inner.materials.electrode as THREE.ShaderMaterial;
    expect(material.uniforms.uBand.value).toBe(BAND_PX * inner.pixelRatio);

    viewer.setElectrodes(arrays(), null);
    expect(rounded(inner.electrodes?.geometry.getAttribute('aBand').array ?? [])).toEqual(
      Array(12).fill(0)
    );
  });

  it('draws a contact in grey where its colour cannot be read', () => {
    const { viewer, inner } = make();
    const unreadable = { id: 'A', color: 'no colour', coordinates: Float32Array.of(100, 200, 300) };

    viewer.setElectrodes([unreadable], null);

    expect(rounded(looksOf(inner) ?? [])).toEqual([...sRGB('#808080'), 1]);
  });

  it("places electrodes it was given before the data around the data's centre once it comes", () => {
    const { viewer, inner } = make();
    viewer.setElectrodes(arrays(), null);
    expect(rounded(contactsOf(inner) ?? []).slice(0, 3)).toEqual([110, 220, 300]);

    viewer.setData(circuit());
    expect(rounded(contactsOf(inner) ?? []).slice(0, 3)).toEqual([10, 20, 0]);

    frames(inner);
    viewer.setElectrodes(arrays(), 'A');
    expect(frames(inner)).toBe(1);
  });

  it('keeps its mesh while the contacts fit in it, and makes a larger one when they do not', () => {
    const { viewer, inner } = make();
    viewer.setElectrodes(arrays(), null);
    const first = inner.electrodes as Quads;
    const dispose = vi.spyOn(first.geometry, 'dispose');

    viewer.setElectrodes(arrays().slice(0, 1), 'A');
    expect(inner.electrodes).toBe(first);
    expect(first.geometry.instanceCount).toBe(2);

    viewer.setElectrodes([], null);
    expect(inner.electrodes).toBe(first);
    expect(first.visible).toBe(false);

    viewer.setElectrodes(arrays(), null);
    expect(inner.electrodes).toBe(first);
    expect(first.visible).toBe(true);
    expect(first.geometry.instanceCount).toBe(3);
    expect(dispose).not.toHaveBeenCalled();

    const more = { id: 'C', color: '#d43c3c', coordinates: Float32Array.of(100, 200, 300) };
    viewer.setElectrodes([...arrays(), more], null);
    expect(dispose).toHaveBeenCalledTimes(1);
    expect(first.parent).toBeNull();
    expect(inner.electrodes?.geometry.instanceCount).toBe(4);
  });

  it('draws contacts as wide as the radius setting, and a pixel or more across at the least', () => {
    const { viewer, inner } = make();
    const { uRadius, uMinRadius, uViewport } = inner.materials.electrode.uniforms;
    expect(uViewport).toBe(inner.uniforms.uViewport);

    frames(inner);
    viewer.setElectrodeRadius(5);
    expect(uRadius.value).toBe(5);
    expect(uMinRadius.value).toBe(1);
    // None are drawn yet.
    expect(frames(inner)).toBe(0);

    viewer.setElectrodes(arrays(), null);
    frames(inner);
    viewer.setElectrodeRadius(20);
    expect(uRadius.value).toBe(20);
    expect(uMinRadius.value).toBe(3);
    expect(frames(inner)).toBe(1);
  });

  it('draws no frame for a highlight where there are no electrodes', () => {
    const { viewer, inner } = make();
    viewer.setElectrodes([], null);
    expect(inner.electrodes).toBeNull();

    frames(inner);
    viewer.setElectrodes([], 'A');
    expect(frames(inner)).toBe(0);
  });

  it('draws no frame and uploads nothing for electrodes as they are drawn already', () => {
    const { viewer, inner } = make();
    viewer.setData(circuit());
    viewer.setElectrodes(arrays(), 'A');
    const contacts = inner.electrodes?.geometry.getAttribute('aContact') as THREE.BufferAttribute;
    const version = contacts.version;

    frames(inner);
    viewer.setElectrodes(arrays(), 'A');
    expect(frames(inner)).toBe(0);
    expect(contacts.version).toBe(version);

    viewer.setElectrodes(arrays().slice(0, 1), 'A');
    expect(frames(inner)).toBe(1);
  });

  it('finds the electrode at a point of the view, or the nearest contact within 7 pixels', () => {
    const { viewer, inner } = make();
    viewer.setData(circuit());
    // Contacts too small to see: the reach is all there is to them.
    viewer.setElectrodeRadius(0.001);
    viewer.setElectrodes(arrays(), null);
    const [x, y] = drawnAt(inner, [95, 190, 300]);

    expect(viewer.electrodeAt(x, y)).toEqual({ id: 'B', contact: [95, 190, 300] });
    expect(viewer.electrodeAt(x + 6, y)).toEqual({ id: 'B', contact: [95, 190, 300] });
    expect(viewer.electrodeAt(x + 8, y)).toBeNull();
    expect(viewer.electrodeAt(...drawnAt(inner, [100, 200, 300]))).toEqual({
      id: 'A',
      contact: [100, 200, 300],
    });
  });

  it("finds a contact within its drawn radius, the highlighted array's half again as wide", () => {
    const { viewer, inner } = make();
    viewer.setData(circuit());
    viewer.setElectrodeRadius(3);
    viewer.setElectrodes(arrays(), null);
    const [x, y] = drawnAt(inner, [95, 190, 300]);
    const perUm = drawnAt(inner, [96, 190, 300])[0] - x;
    // Wider than the reach any contact has.
    expect(3 * perUm).toBeGreaterThan(7);

    // The disc and the ring's pixel round it.
    expect(viewer.electrodeAt(x + 3 * perUm + 0.9, y)?.id).toBe('B');
    expect(viewer.electrodeAt(x + 3 * perUm + 1.1, y)).toBeNull();
    viewer.setElectrodes(arrays(), 'B');
    expect(viewer.electrodeAt(x + 4.6 * perUm, y)?.id).toBe('B');
  });

  it("rings each contact in the theme's foreground, a CSS pixel wide on any screen", () => {
    const { viewer, inner } = make(2);
    const { uRing, uRingColour } = inner.materials.electrode.uniforms;
    expect(uRing.value).toBe(2);
    expect(rounded(uRingColour.value.toArray())).toEqual(sRGB('#1a1a1a'));
    viewer.setDark(true);
    expect(uRingColour.value.toArray()).toEqual([1, 1, 1]);
  });

  it("turns a point of the view back into the circuit's frame, as deep in the view as a point given", () => {
    const { viewer, inner } = make();
    viewer.setData(circuit());
    const contact: [number, number, number] = [95, 190, 300];
    const [x, y] = drawnAt(inner, contact);

    expect(rounded(viewer.fromScreen(x, y, contact))).toEqual(contact);
    const moved = viewer.fromScreen(x + 20, y - 10, contact);
    const [mx, my] = drawnAt(inner, moved);
    expect(mx).toBeCloseTo(x + 20);
    expect(my).toBeCloseTo(y - 10);
    const depth = (p: number[]) => centred(p).applyMatrix4(inner.camera.matrixWorldInverse).z;
    expect(depth(moved)).toBeCloseTo(depth(contact));
  });

  it('draws neither segments nor somas where the data has none', () => {
    const { viewer, inner } = make();
    viewer.setData({
      ...circuit(),
      segments: new Float32Array(0),
      segmentCells: new Uint32Array(0),
      segmentTypes: new Uint8Array(0),
      somas: Float32Array.of(NaN, NaN, NaN, 0),
    });
    expect(segmentsOf(inner).visible).toBe(false);
    expect(somasOf(inner).visible).toBe(false);
  });

  it("draws no morphologies of more cells than a segment's word has room for, saying so", () => {
    const { viewer, inner } = make();
    const said = vi.spyOn(console, 'error').mockImplementation(() => {});
    // Only the count is read of the somas, before anything is drawn.
    const somas = { length: 4 * (CELL_MASK + 2) } as unknown as Float32Array;
    viewer.setData({ ...circuit(), somas });
    expect(said).toHaveBeenCalledTimes(1);
    said.mockRestore();
    expect(inner.chunks.children).toHaveLength(0);
    expect(inner.uniforms.uCells.value).toBeNull();
  });

  it('frees the geometries and the cell table of the data it had, for other data and for none', () => {
    const { viewer, inner } = make();
    viewer.setData(circuit());
    const disposed = () => {
      const table = inner.uniforms.uCells.value as THREE.DataTexture;
      return [segmentsOf(inner).geometry, somasOf(inner).geometry, table].map((o) =>
        vi.spyOn(o, 'dispose')
      );
    };
    const first = disposed();
    viewer.setData(circuit());
    for (const dispose of first) expect(dispose).toHaveBeenCalledTimes(1);
    expect(inner.chunks.children).toHaveLength(1);

    const second = disposed();
    frames(inner);
    viewer.setData(null);
    for (const dispose of second) expect(dispose).toHaveBeenCalledTimes(1);
    expect(inner.chunks.children).toHaveLength(0);
    expect(somasOf(inner)).toBeUndefined();
    expect(inner.uniforms.uCells.value).toBeNull();
    expect(inner.uniforms.uGlow.value).toBeNull();
    expect(frames(inner)).toBe(1);
  });

  it('frees what it holds when it is disposed of', async () => {
    const { viewer, inner } = make();
    viewer.setData(circuit());
    viewer.setElectrodes(arrays(), null);
    await viewer.pick(10, 10);
    const freed = [
      segmentsOf(inner).geometry,
      somasOf(inner).geometry,
      inner.uniforms.uCells.value as THREE.DataTexture,
      inner.uniforms.uGlow.value as THREE.DataTexture,
      ...inner.materials.soma,
      inner.look.material,
      ...inner.materials.ids.segment,
      ...inner.materials.ids.soma,
      inner.materials.ids.cloud,
      inner.materials.cloud,
      inner.idTarget as THREE.WebGLRenderTarget,
      (inner.electrodes as Quads).geometry,
      inner.materials.electrode,
    ].map((o) => vi.spyOn(o, 'dispose'));
    viewer.dispose();
    viewers = [];
    for (const dispose of freed) expect(dispose).toHaveBeenCalledTimes(1);
  });

  it('tells once that its context was lost, to be made anew, and not when it lets the context go itself', () => {
    const host = document.body.appendChild(document.createElement('div'));
    const onLost = vi.fn();
    const viewer = new CircuitMorphologyViewer(host, onLost);
    const canvas = host.querySelector('canvas') as HTMLCanvasElement;
    canvas.dispatchEvent(new Event('webglcontextlost'));
    canvas.dispatchEvent(new Event('webglcontextlost'));
    expect(onLost).toHaveBeenCalledTimes(1);

    const kept = vi.fn();
    const other = new CircuitMorphologyViewer(host, kept);
    const its = host.querySelectorAll('canvas')[1];
    other.dispose();
    its.dispatchEvent(new Event('webglcontextlost'));
    viewer.dispose();
    expect(kept).not.toHaveBeenCalled();
  });

  it('frees the somas and the shade when it is disposed of', () => {
    const { viewer, inner } = make();
    viewer.setSomas(somas());
    const freed = [
      pieceOf(inner).pyramids.geometry,
      inner.cloudUniforms.uShade.value as THREE.DataTexture,
    ].map((o) => vi.spyOn(o, 'dispose'));
    viewer.dispose();
    viewers = [];
    for (const dispose of freed) expect(dispose).toHaveBeenCalledTimes(1);
  });
});

describe("the circuit morphology viewer's spike replay", () => {
  /** Cell 0 fires at 10 ms and cell 2 at 50, in a recording of 100 ms; the rest are past any circuit. */
  const SPIKES = {
    cellIndices: Uint32Array.of(0, 2, 0xffffffff),
    times: Float32Array.of(10, 50, 60),
    timeMinInMs: 0,
    timeMaxInMs: 100,
  };
  const glow = (inner: Internals) => [
    ...((inner.uniforms.uGlow.value as THREE.DataTexture).image.data as Uint8Array).subarray(0, 3),
  ];
  /** A glow as the cell table keeps it. */
  const shaped = (glow: number) => Math.round(255 * glow ** 0.4);
  let now = 0;

  beforeAll(() => {
    vi.spyOn(performance, 'now').mockImplementation(() => now);
  });

  /** A turn of the loop, as long after the last as this. */
  function turnAfter(inner: Internals, ms: number): number {
    now += ms;
    return frames(inner);
  }

  it("glows each cell by its spikes at the replay's moment, from the cell table's glow beside its colours", () => {
    const { viewer, inner } = make();
    viewer.setData(circuit());
    const glowTexture = inner.uniforms.uGlow.value as THREE.DataTexture;
    expect(glowTexture.format).toBe(THREE.RedFormat);
    expect(glowTexture.image.width).toBe(2048);
    viewer.setSpikes(SPIKES);
    expect(glow(inner)).toEqual([0, 0, 0]);

    frames(inner);
    viewer.seekSpikes(10);
    expect(glow(inner)).toEqual([255, 0, 0]);
    expect(frames(inner)).toBe(1);
    // A quarter of a second on screen, at the default 100 ms a second: down to 1/e of it 25 ms on.
    viewer.seekSpikes(50);
    expect(glow(inner)).toEqual([shaped(Math.exp(-40 / 25)), 0, 255]);

    viewer.setSpikeSpeed(200);
    expect(glow(inner)).toEqual([shaped(Math.exp(-40 / 50)), 0, 255]);
    viewer.setSpikeAfterglow(0.125);
    expect(glow(inner)).toEqual([shaped(Math.exp(-40 / 25)), 0, 255]);
    expect(frames(inner)).toBe(1);

    viewer.setSpikes(null);
    expect(glow(inner)).toEqual([0, 0, 0]);
    expect(frames(inner)).toBe(1);
    // No cell glows otherwise: no frame.
    viewer.setSpikeSpeed(100);
    expect(frames(inner)).toBe(0);
  });

  it('rings a glowing soma of the somas view on a light background, in its ring colour, and not on a dark one', () => {
    const { viewer, inner } = make();
    const rim = inner.uniforms.uGlowRim.value;
    expect(rim.w).toBe(1);
    expect(new THREE.Color(rim.x, rim.y, rim.z).getHexString()).toBe('4d4233');
    frames(inner);
    viewer.setDark(true);
    expect(rim.w).toBe(0);
    expect(frames(inner)).toBe(1);
    viewer.setDark(false);
    expect(rim.w).toBe(1);
  });

  it('lights a spiking cell less brightly on a light background, fading as the afterglow says', () => {
    const { viewer, inner } = make();
    const neon = inner.uniforms.uNeon.value;
    expect(neon.toArray()).toEqual(NEON.light);
    viewer.setDark(true);
    expect(neon.toArray()).toEqual(NEON.dark);
    viewer.setDark(false);
    expect(neon.toArray()).toEqual(NEON.light);
    expect(inner.uniforms.uAfterglow.value).toBe(0.25);
    viewer.setSpikeAfterglow(0.5);
    expect(inner.uniforms.uAfterglow.value).toBe(0.5);
  });

  it("holds each cell's soma for its morphology's light to run out from, and lets go of it with them", () => {
    const { viewer, inner } = make();
    const data = circuit();
    viewer.setData(data);
    const somas = inner.uniforms.uSomas.value as THREE.DataTexture;
    expect(somas.type).toBe(THREE.FloatType);
    expect([...(somas.image.data as Float32Array).subarray(0, 4)]).toEqual([
      ...data.somas.subarray(0, 3),
      1,
    ]);
    const dispose = vi.spyOn(somas, 'dispose');
    viewer.setData(null);
    expect(dispose).toHaveBeenCalledOnce();
    expect(inner.uniforms.uSomas.value).toBeNull();
  });

  it('glows round morphologies while there are spikes, unless told not to', () => {
    const { viewer } = make();
    const glowing = () => (viewer as unknown as { glowing: boolean }).glowing;
    viewer.setSpikes(SPIKES);
    expect(glowing()).toBe(false);
    viewer.setData(circuit());
    expect(glowing()).toBe(true);
    viewer.setSpikeGlow(false);
    expect(glowing()).toBe(false);
    viewer.setSpikeGlow(true);
    viewer.setSpikes(null);
    expect(glowing()).toBe(false);
  });

  it('lights the cells of data that comes after the spikes', () => {
    const { viewer, inner } = make();
    viewer.setSpikes(SPIKES);
    viewer.seekSpikes(50);
    viewer.setData(circuit());
    expect(glow(inner)[2]).toBe(255);
  });

  it('tells of the moment whenever it moves, but not where it stays', () => {
    const { viewer } = make();
    viewer.setData(circuit());
    const told = vi.fn();
    const stop = viewer.onSpikeTime(told);
    viewer.setSpikes(SPIKES);
    viewer.seekSpikes(30);
    viewer.seekSpikes(30);
    viewer.setSpikeSpeed(50);
    viewer.setSpikeAfterglow(1);
    expect(told.mock.calls).toEqual([[0], [30]]);

    stop();
    viewer.seekSpikes(40);
    expect(told).toHaveBeenCalledTimes(2);
  });

  it('moves on a frame at a time while it plays, and stops at the end of the spikes, which it tells of', () => {
    const { viewer, inner } = make();
    viewer.setData(circuit());
    viewer.setSpikes(SPIKES);
    const times: number[] = [];
    const playing = vi.fn();
    viewer.onSpikeTime((time) => times.push(time));
    viewer.onSpikesPlaying(playing);
    frames(inner);
    frames(inner);
    expect(inner.renderer.loop).toBeNull();

    viewer.setSpikesPlaying(true);
    expect(playing.mock.calls).toEqual([[true]]);
    // 40 ms of the page is 4 ms of the replay: a frame to start the loop, then none while nothing glows.
    expect(turnAfter(inner, 40)).toBe(1);
    expect(times.at(-1)).toBeCloseTo(4);
    expect(turnAfter(inner, 40)).toBe(0);
    expect(times.at(-1)).toBeCloseTo(8);
    expect(inner.renderer.loop).not.toBeNull();
    expect(turnAfter(inner, 30)).toBe(1);
    expect(times.at(-1)).toBeCloseTo(11);
    expect(glow(inner)[0]).toBe(shaped(Math.exp(-1 / 25)));
    // A frame is worth a quarter of a second at the most: a page away for longer takes up where it was.
    turnAfter(inner, 10_000);
    expect(times.at(-1)).toBeCloseTo(36);

    for (let turn = 0; turn < 10 && times.at(-1) !== 100; turn++) turnAfter(inner, 250);
    expect(times.at(-1)).toBe(100);
    expect(playing.mock.calls).toEqual([[true], [false]]);
    turnAfter(inner, 16);
    expect(inner.renderer.loop).toBeNull();

    // Played again at the end, it starts from the beginning.
    viewer.setSpikesPlaying(true);
    expect(times.at(-1)).toBe(0);
  });

  it('stops playing for spikes handed over in the middle, and tells of it', () => {
    const { viewer } = make();
    viewer.setData(circuit());
    viewer.setSpikes(SPIKES);
    const playing = vi.fn();
    viewer.onSpikesPlaying(playing);
    viewer.setSpikesPlaying(true);
    viewer.setSpikesPlaying(true);
    viewer.setSpikes({ ...SPIKES });
    expect(playing.mock.calls).toEqual([[true], [false]]);
    viewer.setSpikes(SPIKES);
    expect(playing).toHaveBeenCalledTimes(2);
  });

  it('lets go of its listeners when it is disposed of', () => {
    const { viewer } = make();
    viewer.setData(circuit());
    viewer.setSpikes(SPIKES);
    const told = vi.fn();
    viewer.onSpikeTime(told);
    viewer.onSpikesPlaying(told);
    viewer.dispose();
    viewers = [];
    viewer.seekSpikes(20);
    viewer.setSpikesPlaying(true);
    expect(told).not.toHaveBeenCalled();
  });
});

/** Two cells of population A, 100 µm apart, and one of population B far from them. */
function somas(
  populations = [
    { name: 'A', cells: 2 },
    { name: 'B', cells: 1 },
  ]
): CircuitSomas {
  const all = [0, 0, 0, 100, 0, 0, 1000, 1000, 1000];
  const cells = populations.reduce((sum, population) => sum + population.cells, 0);
  return { positions: Float32Array.from(all.slice(0, 3 * cells)), populations };
}
const HIDE_B: CellColors = { palette: [null, false], columnByCell: Uint16Array.of(0, 0, 1) };

describe('the somas, before any morphology is in', () => {
  it("draws a pyramid a soma from the page's positions, each with its cell, in pieces three leaves out of view", () => {
    const { viewer, inner } = make();
    viewer.setSomas(somas());
    expect(inner.cloud?.pieces).toHaveLength(1);
    const { pyramids, reach } = pieceOf(inner);
    expect(pyramids.parent).toBe(inner.surfaces);
    expect(pyramids.material).toBe(inner.materials.cloud);
    expect(pyramids.frustumCulled).toBe(true);
    expect(pyramids.geometry.instanceCount).toBe(3);
    const attribute = (name: string) => [...pyramids.geometry.getAttribute(name).array];
    const where = [
      [0, 0, 0],
      [100, 0, 0],
      [1000, 1000, 1000],
    ];
    const cells = attribute('aCell');
    expect([...cells].sort()).toEqual([0, 1, 2]);
    expect(attribute('aPosition')).toEqual(cells.flatMap((cell) => where[cell]));
    // Round its somas' box, less the view's origin, and a soma glowing in full more.
    const sphere = pyramids.geometry.boundingSphere as THREE.Sphere;
    const centre = new THREE.Vector3(500, 500, 500).sub(new THREE.Vector3(...inner.centre));
    expect(rounded(sphere.center.toArray())).toEqual(rounded(centre.toArray()));
    expect(reach).toBeCloseTo(500 * Math.sqrt(3), 3);
    expect(sphere.radius).toBeCloseTo(reach + 1.7, 3);
    viewer.setSomaRadius(10);
    expect(sphere.radius).toBeCloseTo(reach + 17, 3);
    expect(inner.cloudUniforms.uShade.value).toBeInstanceOf(THREE.DataTexture);
    // The cell table's, which the somas share with the morphologies.
    expect(texel(inner, 0)).toEqual([...rgb(DEFAULT_NEURON_COLOR), 255]);
  });

  it('draws a piece as flat quads while its somas are under 3 pixels round, and as pyramids again past 3.6', () => {
    const { viewer, inner } = make();
    viewer.setSomas(somas());
    const { pyramids, flat, ids } = pieceOf(inner);
    for (const name of ['aPosition', 'aCell']) {
      expect(flat.geometry.getAttribute(name)).toBe(pyramids.geometry.getAttribute(name));
    }
    expect(flat.geometry.boundingSphere).toBe(pyramids.geometry.boundingSphere);
    expect(flat.geometry.getAttribute('position').count).toBe(4);
    expect([flat.parent, flat.material, flat.frustumCulled]).toEqual([
      inner.surfaces,
      inner.materials.cloud,
      true,
    ]);
    const umPerPx = viewer.currentPixelScale as number;
    const drawnAt = (px: number) => {
      viewer.setSomaRadius(px * umPerPx);
      frames(inner);
      return { flat: flat.visible, pyramids: pyramids.visible };
    };
    expect(drawnAt(2.9)).toEqual({ flat: true, pyramids: false });
    expect(drawnAt(3.5)).toEqual({ flat: true, pyramids: false });
    expect(drawnAt(3.7)).toEqual({ flat: false, pyramids: true });
    expect(drawnAt(3.5)).toEqual({ flat: false, pyramids: true });
    // The pick's are pyramids at any size.
    expect(ids.geometry).toBe(pyramids.geometry);

    viewer.setData(ofTheSomas());
    expect([flat.visible, pyramids.visible, ids.visible]).toEqual([false, false, false]);
  });

  it('draws moving frames at less of the resolution while they cost the GPU over 22 ms, and still ones at all of it', () => {
    const { viewer, inner } = make(2);
    viewer.setSomas(somas());
    const ratios = () => inner.renderer.setPixelRatio.mock.calls.map(([ratio]) => ratio);
    const drawn = (moving: boolean) => {
      inner.renderer.setPixelRatio.mockClear();
      inner.beforeDraw(moving);
      return { ratios: ratios(), timing: inner.timing?.kind ?? null };
    };
    // The first two moving frames at a resolution are not timed: a GPU waking up draws them slowly.
    expect(drawn(true)).toEqual({ ratios: [], timing: null });
    expect(drawn(true)).toEqual({ ratios: [], timing: null });
    expect(drawn(true)).toEqual({ ratios: [], timing: 'moving' });
    // No occlusion to leave out on WebGL 2.
    expect(inner.aoMoving).toBe(false);
    for (const ms of [30, 31, 29]) measure(inner, 'moving', ms);
    expect(drawn(true)).toEqual({ ratios: [2 * Math.SQRT1_2], timing: null });
    // A snapshot taken then is drawn still, at all of it.
    vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValueOnce({
      fillRect: vi.fn(),
      drawImage: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    inner.renderer.setPixelRatio.mockClear();
    viewer.snapshot();
    expect([ratios(), inner.timing?.kind]).toEqual([[2], 'still']);
    expect(drawn(true)).toEqual({ ratios: [2 * Math.SQRT1_2], timing: null });
    // The dots' least radius and ring as wide on screen as at all of it.
    const { electrode, synapse, marker } = inner.materials;
    const dotScales = () =>
      [electrode, synapse, marker].map((material) => material.uniforms.uScale.value);
    expect(dotScales()).toEqual([Math.SQRT1_2, Math.SQRT1_2, Math.SQRT1_2]);
    expect(drawn(false)).toEqual({ ratios: [2], timing: 'still' });
    expect(dotScales()).toEqual([1, 1, 1]);
    // A still frame well within the budget has moving ones drawn at all of it again.
    measure(inner, 'still', 5);
    expect(drawn(true).ratios).toEqual([]);

    // Over morphologies, at all of it and untimed.
    for (const ms of [30, 31, 29]) measure(inner, 'moving', ms);
    viewer.setData(ofTheSomas());
    expect(drawn(true)).toEqual({ ratios: [], timing: null });
  });

  it('where the tier occludes, leaves the occlusion out of moving frames over the somas first, whatever it saves', () => {
    class Occluding extends CircuitMorphologyViewer {
      protected override get occludes(): boolean {
        return true;
      }
    }
    const host = document.body.appendChild(document.createElement('div'));
    Object.defineProperties(host, { clientWidth: { value: 400 }, clientHeight: { value: 300 } });
    FakeRenderer.devicePixelRatio = 2;
    const viewer = new Occluding(host);
    viewers.push(viewer);
    const inner = viewer as unknown as Internals;
    viewer.setSomas(somas());
    const drawn = (moving: boolean) => {
      inner.renderer.setPixelRatio.mockClear();
      inner.beforeDraw(moving);
      return {
        ratios: inner.renderer.setPixelRatio.mock.calls.map(([ratio]) => ratio),
        ao: inner.aoMoving,
      };
    };
    const timed = () =>
      [1, 2, 3].map(() => {
        inner.beforeDraw(true);
        return inner.timing?.kind ?? null;
      });
    expect(drawn(true)).toEqual({ ratios: [], ao: true });
    expect(timed()).toEqual([null, 'moving', 'moving']);
    for (const ms of [30, 31, 29]) measure(inner, 'moving', ms);
    expect(drawn(true)).toEqual({ ratios: [], ao: false });
    // Drawn without it, at the same resolution, the first two frames are not timed either.
    expect(inner.timing).toBeNull();
    expect(timed()).toEqual([null, 'moving', 'moving']);
    // 29 ms is 3% less, kept all the same: the resolution next.
    for (const ms of [29, 29, 29]) measure(inner, 'moving', ms);
    expect(drawn(true)).toEqual({ ratios: [2 * Math.SQRT1_2], ao: false });
    measure(inner, 'still', 5);
    expect(drawn(true)).toEqual({ ratios: [2], ao: true });
    inner.beforeDraw(false);
    const somasStill = inner.timing;

    // Over morphologies, the occlusion alone, timed on its own: never the resolution.
    viewer.setData(ofTheSomas());
    expect(drawn(true)).toEqual({ ratios: [], ao: true });
    expect(timed()).toEqual([null, 'moving', 'moving']);
    for (const ms of [30, 31, 29]) measure(inner, 'moving', ms);
    expect(drawn(true)).toEqual({ ratios: [], ao: false });
    // A still frame of the somas, told of only now, is the somas' to step by.
    if (somasStill) inner.measured(somasStill, 5);
    expect(somasStill?.kind).toBe('still');
    expect(drawn(true).ao).toBe(false);
    timed();
    for (const ms of [40, 40, 40]) measure(inner, 'moving', ms);
    expect(drawn(true)).toEqual({ ratios: [], ao: false });
    measure(inner, 'still', 5);
    expect(drawn(true)).toEqual({ ratios: [], ao: true });
  });

  it('keeps the occlusion out of moving frames over morphologies where the tier draws none', () => {
    const { viewer, inner } = make();
    viewer.setData(ofTheSomas());
    inner.beforeDraw(true);
    expect(inner.aoMoving).toBe(false);
    inner.beforeDraw(true);
    inner.beforeDraw(true);
    expect(inner.timing).toBeNull();
  });

  it('picks with the same pyramids in their numbers', () => {
    const { viewer, inner } = make();
    viewer.setSomas(somas());
    const [ids] = inner.ids.children as Quads[];
    expect(inner.ids.children).toHaveLength(1);
    expect(ids).toBe(pieceOf(inner).ids);
    expect(ids.geometry).toBe(pieceOf(inner).pyramids.geometry);
    expect(ids.material).toBe(inner.materials.ids.cloud);
    expect(ids.frustumCulled).toBe(true);
    expect(inner.renderer.compile).toHaveBeenCalledWith(inner.ids, inner.camera);
  });

  it('frames the somas, about the mean of them all, and takes it off every position', () => {
    const { viewer, inner } = make();
    const reset = vi.spyOn(viewer, 'resetView');
    viewer.setSomas(somas());
    expect(reset).toHaveBeenCalledTimes(1);
    expect(rounded(inner.centre)).toEqual([366.667, 333.333, 333.333]);
    expect(rounded(inner.cloudUniforms.uOffset.value.toArray())).toEqual(rounded(inner.centre));
    expect(frames(inner)).toBe(1);
  });

  it('keeps the view where populations are added or taken away, and frames it for others', () => {
    const { viewer, inner } = make();
    const reset = vi.spyOn(viewer, 'resetView');
    viewer.setSomas(somas([{ name: 'A', cells: 2 }]));
    const centre = inner.centre;
    viewer.setSomas(somas());
    viewer.setSomas(somas([{ name: 'B', cells: 1 }]));
    expect(reset).toHaveBeenCalledTimes(1);
    // Where the first somas were drawn about.
    expect(inner.centre).toBe(centre);
    expect(inner.cloudUniforms.uOffset.value.toArray()).toEqual(centre);

    viewer.setSomas(somas([{ name: 'C', cells: 1 }]));
    expect(reset).toHaveBeenCalledTimes(2);
  });

  it("frames the somas drawn on a reset, about their mean, a soma's radius beyond the farthest of them", () => {
    const { viewer, inner } = make();
    viewer.setSomas(somas());
    viewer.setSomaRadius(10);
    viewer.setCellColors(HIDE_B);
    viewer.resetView();
    const middle = new THREE.Vector3(50, 0, 0).sub(new THREE.Vector3(...inner.centre));
    expect(rounded(inner.controls.target.toArray())).toEqual(rounded(middle.toArray()));
    const camera = inner.camera as THREE.OrthographicCamera;
    // 60 µm either side across a view 4/3 as wide as it is high, 92% of the way to its edge.
    expect(camera.top).toBeCloseTo(45 / 0.92);
    expect(rounded([camera.position.x, camera.position.y])).toEqual(rounded([middle.x, middle.y]));

    // None drawn, all of them.
    viewer.setCellColors({ palette: [false], columnByCell: Uint16Array.of(0, 0, 0) });
    viewer.resetView();
    expect(rounded(inner.controls.target.toArray())).toEqual([0, 0, 0]);
  });

  it('takes a radius without framing again, and bounds every soma as large as one glowing in full', () => {
    const { viewer, inner } = make();
    viewer.setSomas(somas());
    const reset = vi.spyOn(viewer, 'resetView');
    frames(inner);
    viewer.setSomaRadius(10);
    expect(reset).not.toHaveBeenCalled();
    expect(inner.cloudUniforms.uRadius.value).toBe(10);
    expect(frames(inner)).toBe(1);
    // 633.3 µm from the mean to the far soma on x, either way, and 17 µm.
    expect(inner.bounds.max.x).toBeCloseTo(633.333 + 17, 2);
    expect(inner.bounds.min.x).toBeCloseTo(-633.333 - 17, 2);
    viewer.setSomaRadius(10);
    expect(frames(inner)).toBe(0);
  });

  it('blends translucent somas, writing their depth still, and keeps one at no opacity drawn', () => {
    const { viewer, inner } = make();
    viewer.setSomas(somas());
    const material = inner.materials.cloud;
    expect([material.transparent, material.depthWrite]).toEqual([false, true]);
    const version = material.version;
    viewer.setSomaOpacity(0.2);
    expect(inner.cloudUniforms.uOpacity.value).toBe(0.2);
    expect([material.transparent, material.depthWrite]).toEqual([true, true]);
    expect(material.version).toBe(version + 1);
    viewer.setSomaOpacity(0);
    expect(inner.cloudUniforms.uOpacity.value).toBe(1 / 255);
    expect(material.version).toBe(version + 1);
    viewer.setSomaOpacity(1);
    expect([inner.cloudUniforms.uOpacity.value, material.transparent]).toEqual([1, false]);
  });

  it('tells the tier the somas are drawn alone and opaque, which the occlusion shades', () => {
    const { viewer, inner } = make();
    expect(inner.drawsOpaqueSomas).toBe(false);
    viewer.setSomas(somas());
    expect(inner.drawsOpaqueSomas).toBe(true);
    viewer.setSomaOpacity(0.2);
    expect(inner.drawsOpaqueSomas).toBe(false);
    viewer.setSomaOpacity(1);
    viewer.setData(ofTheSomas());
    expect(inner.drawsOpaqueSomas).toBe(false);
    viewer.setData(null);
    expect(inner.drawsOpaqueSomas).toBe(true);
  });

  it('tells the tier of the somas it may cull, and hides the pieces where it does, but for the pick', () => {
    const { viewer, inner } = make();
    const placed = vi.spyOn(inner, 'placeSomas');
    const given = somas();
    viewer.setSomas(given);
    const piece = pieceOf(inner);
    expect(placed).toHaveBeenLastCalledWith(given.positions, [piece.pyramids.geometry]);
    expect(inner.cullsSomas).toBe(false);
    inner.beforeDraw(false);
    expect([piece.pyramids.visible || piece.flat.visible, piece.ids.visible]).toEqual([true, true]);

    Object.defineProperty(inner, 'cullsSomas', { get: () => true, configurable: true });
    inner.beforeDraw(false);
    expect([piece.pyramids.visible, piece.flat.visible, piece.ids.visible]).toEqual([
      false,
      false,
      true,
    ]);
    viewer.setSomas(null);
    expect(placed).toHaveBeenLastCalledWith(null, []);
  });

  it('tells the tier the view was set, framed or turned to an axis, which a zoom does not', () => {
    const { viewer, inner } = make();
    viewer.setSomas(somas());
    const set = vi.spyOn(inner, 'viewSet');
    viewer.resetView();
    viewer.setZoom(2);
    viewer.viewAlong(0, 1);
    expect(set).toHaveBeenCalledTimes(2);
  });

  it('draws translucent somas whole, in the page’s order, in place of the pieces, and hides them opaque', () => {
    const { viewer, inner } = make();
    const given = somas();
    viewer.setSomas(given);
    expect(inner.cloud?.whole).toBeNull();
    viewer.setSomaOpacity(0.2);
    const whole = inner.cloud?.whole as Quads;
    expect([whole.parent, whole.material, whole.frustumCulled, whole.visible]).toEqual([
      inner.surfaces,
      inner.materials.wholeCloud,
      false,
      true,
    ]);
    expect(whole.geometry.getAttribute('aPosition').array).toBe(given.positions);
    // Each soma the cell of its instance.
    expect(whole.geometry.getAttribute('aCell')).toBeUndefined();
    expect(whole.geometry.instanceCount).toBe(3);
    expect(inner.materials.wholeCloud.defines).toHaveProperty('WHOLE');
    const { pyramids, flat, ids } = pieceOf(inner);
    frames(inner);
    expect([pyramids.visible, flat.visible, ids.visible]).toEqual([false, false, true]);
    // Over morphologies, not drawn.
    viewer.setData(ofTheSomas());
    expect(whole.visible).toBe(false);
    viewer.setData(null);
    expect(whole.visible).toBe(true);

    const freed = vi.spyOn(whole.geometry, 'dispose');
    viewer.setSomaOpacity(1);
    expect(inner.cloud?.whole).toBe(whole);
    expect(whole.visible).toBe(false);
    expect(freed).not.toHaveBeenCalled();
    expect(pyramids.visible || flat.visible).toBe(true);
    viewer.setSomaOpacity(0.5);
    expect(inner.cloud?.whole).toBe(whole);
    expect(whole.visible).toBe(true);
    // Somas that come in translucent.
    viewer.setSomas(somas());
    expect(freed).toHaveBeenCalledTimes(1);
    expect(inner.cloud?.whole?.visible).toBe(true);
  });

  it('cuts the cloud once the order worked out off the page is in, for these somas only', async () => {
    const { viewer, inner } = make();
    const given = somas();
    let answer: (sorted: MortonSorted) => void = () => {};
    viewer.setSomas(given, null, new Promise((resolve) => (answer = resolve)));
    expect(inner.cloud?.pieces).toEqual([]);
    expect(inner.cloud?.somas).toBe(given);
    // Drawn whole meanwhile.
    const whole = inner.cloud?.whole as Quads;
    expect(whole.visible).toBe(true);

    answer(mortonSorted(given.positions));
    await Promise.resolve();
    expect(inner.cloud?.pieces).toHaveLength(1);
    expect(pieceOf(inner).pyramids.parent).toBe(inner.surfaces);
    expect(whole.visible).toBe(false);

    let late: (sorted: MortonSorted) => void = () => {};
    viewer.setSomas(given, null, new Promise((resolve) => (late = resolve)));
    viewer.setSomas(somas());
    const kept = inner.cloud?.pieces;
    late(mortonSorted(given.positions));
    await Promise.resolve();
    expect(inner.cloud?.pieces).toBe(kept);
  });

  it('takes no order asked for these somas before they were set again', async () => {
    const { viewer, inner } = make();
    const given = somas();
    const aborted = Promise.reject(new Error('aborted'));
    viewer.setSomas(given, null, aborted);
    let answer: (sorted: MortonSorted) => void = () => {};
    viewer.setSomas(given, null, new Promise((resolve) => (answer = resolve)));
    await aborted.catch(() => {});
    await Promise.resolve();
    expect(inner.cloud?.pieces).toEqual([]);
    answer(mortonSorted(given.positions));
    await Promise.resolve();
    expect(inner.cloud?.pieces).toHaveLength(1);
    expect(inner.surfaces.children.filter((mesh) => mesh.name === 'somas')).toHaveLength(3);
  });

  it('cuts the cloud here where the order could not be worked out off the page', async () => {
    const { viewer, inner } = make();
    viewer.setSomas(somas(), null, Promise.reject(new Error('no worker')));
    await Promise.resolve();
    await Promise.resolve();
    expect(inner.cloud?.pieces).toHaveLength(1);
  });

  it('takes how crowded each soma is, for these somas only', () => {
    const { viewer, inner } = make();
    const given = somas();
    viewer.setSomas(given);
    // Every other byte: how crowded each cell is.
    const shade = () => {
      const bytes = (inner.cloudUniforms.uShade.value as THREE.DataTexture).image
        .data as Uint8Array;
      return [bytes[0], bytes[2], bytes[4]];
    };
    expect(shade()).toEqual([128, 128, 128]);
    frames(inner);
    viewer.setCrowding(given, Uint8Array.of(255, 200, 0));
    expect(shade()).toEqual([255, 200, 0]);
    expect(frames(inner)).toBe(1);
    // Other somas of as many cells.
    viewer.setCrowding(somas(), Uint8Array.of(1, 2, 3));
    expect(shade()).toEqual([255, 200, 0]);
    // Other somas begin half crowded again.
    viewer.setSomas(somas());
    expect(shade()).toEqual([128, 128, 128]);
  });

  it('keeps the somas over morphologies of other cells, and has them back after morphologies alone', () => {
    const { viewer, inner } = make();
    const reset = vi.spyOn(viewer, 'resetView');
    viewer.setSomas(somas([{ name: 'A', cells: 2 }]));
    const { cloud } = inner;
    viewer.setData(circuit());
    expect(inner.cloud).toBe(cloud);
    expect(cloud?.pieces[0].pyramids.visible).toBe(true);
    expect(inner.chunks.children).toHaveLength(0);
    viewer.setData(null);
    expect(cloud?.pieces[0].pyramids.visible).toBe(true);

    viewer.setSomas(null);
    viewer.setData(circuit());
    expect(inner.chunks.children).toHaveLength(1);
    viewer.setSomas(somas());
    expect(inner.chunks.children).toHaveLength(0);
    expect(inner.ids.children).toHaveLength(1);
    expect(reset).toHaveBeenCalledTimes(3);
  });

  it('paints the somas once in the colours they come with, and not again for the same colours', () => {
    const { viewer, inner } = make();
    viewer.setSomas(somas(), HIDE_B);
    const version = (inner.uniforms.uCells.value as THREE.DataTexture).version;
    expect(texel(inner, 2)[3]).toBe(0);
    viewer.setCellColors(HIDE_B);
    expect((inner.uniforms.uCells.value as THREE.DataTexture).version).toBe(version);
  });

  it('glows a soma as it fires, cells numbered as the positions are', () => {
    const { viewer, inner } = make();
    viewer.setSomas(somas());
    viewer.setSpikes({
      cellIndices: Uint32Array.of(2),
      times: Float32Array.of(50),
      timeMinInMs: 0,
      timeMaxInMs: 100,
    });
    viewer.seekSpikes(50);
    const glow = (inner.uniforms.uGlow.value as THREE.DataTexture).image.data as Uint8Array;
    expect([...glow.subarray(0, 3)]).toEqual([0, 0, 255]);
  });
});

/** `circuit()`'s morphologies, of the cells `somas()` places. */
const ofTheSomas = (): CircuitMorphologyData => ({
  ...circuit(),
  populations: somas().populations,
});

describe('the morphologies over the somas', () => {
  it("draw in the somas' place, where the circuit's frame puts them, with the same cells and view", () => {
    const { viewer, inner } = make();
    const reset = vi.spyOn(viewer, 'resetView');
    viewer.setSomas(somas());
    const { cloud, cloudUniforms } = inner;
    const table = inner.uniforms.uCells.value;
    viewer.setCellColors(HIDE_B);
    frames(inner);
    viewer.setData(ofTheSomas());

    expect(reset).toHaveBeenCalledTimes(1);
    expect(inner.cloud).toBe(cloud);
    expect(cloud?.pieces[0].pyramids.visible).toBe(false);
    expect(inner.ids.children.map((mesh) => mesh.visible)).toEqual([false, true, true]);
    expect(inner.uniforms.uCells.value).toBe(table);
    expect(texel(inner, 2)[3]).toBe(0);
    // The data's centre, (100, 200, 300), from the somas' mean.
    const shift = new THREE.Vector3(100, 200, 300).sub(cloudUniforms.uOffset.value);
    expect(rounded(inner.uniforms.uShift.value.toArray())).toEqual(rounded(shift.toArray()));
    const drawn = new THREE.Box3(new THREE.Vector3(-5, -5, -5), new THREE.Vector3(15, 30, 5));
    expect(inner.bounds.containsBox(drawn.translate(shift))).toBe(true);
    expect(frames(inner)).toBe(1);
  });

  it('give the somas their place back when they go, and let go of their own geometries alone', () => {
    const { viewer, inner } = make();
    viewer.setSomas(somas());
    const table = inner.uniforms.uCells.value;
    viewer.setData(ofTheSomas());
    const freed = [segmentsOf(inner).geometry, somasOf(inner).geometry].map((o) =>
      vi.spyOn(o, 'dispose')
    );
    frames(inner);
    viewer.setData(null);
    for (const dispose of freed) expect(dispose).toHaveBeenCalledTimes(1);
    expect(pieceOf(inner).pyramids.visible).toBe(true);
    expect(inner.ids.children.map((mesh) => mesh.visible)).toEqual([true]);
    expect(inner.chunks.children).toHaveLength(0);
    expect(inner.uniforms.uCells.value).toBe(table);
    expect(inner.uniforms.uShift.value.toArray()).toEqual([0, 0, 0]);
    expect(frames(inner)).toBe(1);
  });

  it('frame the view again where they are of other populations', () => {
    const { viewer } = make();
    const reset = vi.spyOn(viewer, 'resetView');
    viewer.setSomas(somas());
    viewer.setData({
      ...circuit(),
      populations: [
        { name: 'A', cells: 2 },
        { name: 'C', cells: 1 },
      ],
    });
    expect(reset).toHaveBeenCalledTimes(2);
  });

  it('frame the cells drawn on a reset, and none hidden', () => {
    const { viewer, inner } = make();
    viewer.setSomas(somas());
    viewer.setData(ofTheSomas());
    viewer.setCellColors(HIDE_B);
    viewer.resetView();
    // Cell 0 alone: its segment, (0, 0, 0) to (10, 0, 0) and 1 µm round, and its soma, 5 µm round the origin.
    const middle = new THREE.Vector3(3, 0, 0).add(inner.uniforms.uShift.value);
    expect(rounded(inner.controls.target.toArray())).toEqual(rounded(middle.toArray()));
  });

  it('are framed as they come in, told to follow, while the view is as the last framing left it', () => {
    const { viewer, inner } = make();
    const reset = vi.spyOn(viewer, 'resetView');
    viewer.setSomas(somas());
    viewer.setData(ofTheSomas(), true);
    expect(reset).toHaveBeenCalledTimes(2);
    const middle = new THREE.Vector3(5, 12.5, 0).add(inner.uniforms.uShift.value);
    expect(rounded(inner.controls.target.toArray())).toEqual(rounded(middle.toArray()));
    // OrbitControls' arithmetic moves nothing.
    inner.camera.position.x *= 1 + 1e-9;
    viewer.setData(ofTheSomas(), true);
    expect(reset).toHaveBeenCalledTimes(3);
    viewer.setData(ofTheSomas());
    expect(reset).toHaveBeenCalledTimes(3);
  });

  it('keep a view that was moved, till a reset frames it again', () => {
    const { viewer, inner } = make();
    const reset = vi.spyOn(viewer, 'resetView');
    viewer.setSomas(somas());
    for (const move of [
      () => inner.camera.position.add(new THREE.Vector3(0, 0, 50)),
      () => inner.controls.target.add(new THREE.Vector3(5, 0, 0)),
      () => inner.camera.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.3),
      () => viewer.setZoom(2),
    ]) {
      viewer.resetView();
      move();
      reset.mockClear();
      viewer.setData(ofTheSomas(), true);
      expect(reset).not.toHaveBeenCalled();
    }
  });

  it('are gone with the somas when other somas come', () => {
    const { viewer, inner } = make();
    viewer.setSomas(somas());
    viewer.setData(ofTheSomas());
    viewer.setSomas(somas());
    expect(inner.chunks.children).toHaveLength(0);
    expect(pieceOf(inner).pyramids.visible).toBe(true);
    expect(inner.ids.children).toHaveLength(1);
  });
});

describe('the morphologies read a box at a time', () => {
  /** The reads asked for, each waiting for the test to end it. */
  let reads: { wanted: BoxRead[]; resolve(): void }[] = [];
  /** A box's segments at each level, the finest first: cell 0's at the first box, cell 2's at the second. */
  const COUNTS = [40, 20, 4];

  /** `circuit()`'s somas and frame, its segments in two boxes either side of its middle. */
  function chunked(): CircuitMorphologyData {
    const none = { segments: new Float32Array(0), segmentCells: new Uint32Array(0) };
    return {
      ...circuit(),
      ...none,
      segmentTypes: new Uint8Array(0),
      chunks: {
        boxes: Float32Array.of(-5, -5, -5, 5, 5, 5, 5, 5, -5, 15, 30, 5),
        levels: [0.125, 0.25, 1].map((toleranceUm, level) => ({
          toleranceUm,
          pruneUm: 0,
          segments: Uint32Array.of(COUNTS[level], COUNTS[level]),
        })),
        packing: PACKING,
        read: (wanted, packed) =>
          new Promise((resolve) => {
            reads.push({
              wanted,
              resolve: () =>
                resolve(
                  wanted.map(({ level, box }) => ({
                    segments: packed
                      ? new Uint32Array(5 * COUNTS[level])
                      : new Float32Array(8 * COUNTS[level]).fill(1),
                    segmentCells: new Uint32Array(COUNTS[level]).fill(2 * box),
                    segmentTypes: new Uint8Array(COUNTS[level]).fill(3),
                  }))
                ),
            });
          }),
      },
    };
  }

  /** The reads asked for so far ended, and what they read placed. */
  async function readAll(inner: Internals) {
    for (const read of reads.splice(0)) read.resolve();
    await new Promise((resolve) => setTimeout(resolve, 0));
    frames(inner);
  }

  beforeEach(() => {
    reads = [];
  });

  it('reads the boxes in view as the first frame wants them, and draws them in one mesh as they come', async () => {
    const { viewer, inner } = make();
    viewer.setData(chunked());
    const segments = segmentsOf(inner);
    expect(segments.visible).toBe(true);
    expect(segments.geometry.instanceCount).toBe(0);
    expect(reads).toHaveLength(0);

    frames(inner);
    expect(reads).toHaveLength(1);
    const { wanted } = reads[0];
    expect(wanted.map(({ box }) => box).sort()).toEqual([0, 1]);
    await readAll(inner);

    expect(segmentsOf(inner)).toBe(segments);
    expect(segments.geometry.instanceCount).toBe(
      wanted.reduce((sum, { level }) => sum + roomFor(COUNTS[level]), 0)
    );
    const words = Array.from(
      segments.geometry.getAttribute('aCell').array.subarray(0, segments.geometry.instanceCount)
    ).filter((w) => w >>> TYPE_SHIFT !== HOLE);
    expect(words).toHaveLength(wanted.reduce((sum, { level }) => sum + COUNTS[level], 0));
    expect(new Set(words.map((w) => w & CELL_MASK))).toEqual(new Set([0, 2]));
  });

  it('asks for the boxes of a pack still coming in as their bytes come, with no frame drawn for them till they are read', () => {
    const { viewer, inner } = make();
    const data = chunked();
    const { arrival, to } = arrivalOf([
      Float64Array.of(90, 100),
      Float64Array.of(50, 60),
      Float64Array.of(10, 20),
    ]);
    (data.chunks as MorphologyChunks).arrival = arrival;
    viewer.setData(data);
    frames(inner);
    expect(reads).toHaveLength(0);
    expect(frames(inner)).toBe(0);

    // The coarsest level newly in is read, with no frame drawn for it until it is.
    to(15);
    expect(frames(inner)).toBe(0);
    expect(reads.flatMap(({ wanted }) => wanted)).toEqual([{ level: 2, box: 0 }]);
  });

  it("frames a reset on the shown cells' somas and their populations' boxes of the sections drawn", () => {
    const { viewer, inner } = make();
    viewer.setSomas(somas());
    const boxes: CircuitMorphologyData['boxes'] = {
      A: {
        2: { min: [-30, -60, -2], max: [2, 0, 2] },
        3: { min: [-2, -1, -1], max: [40, 8, 1] },
      },
      B: { 3: { min: [8, 18, -1], max: [500, 30, 1] } },
    };
    viewer.setData({ ...chunked(), populations: somas().populations, boxes });
    viewer.setCellColors(HIDE_B);
    const framedAbout = (x: number, y: number, z: number) => {
      viewer.resetView();
      const middle = new THREE.Vector3(x, y, z).add(inner.uniforms.uShift.value);
      expect(rounded(inner.controls.target.toArray())).toEqual(rounded(middle.toArray()));
    };
    // Cell 0's soma, 5 µm round the origin, and A's dendrites; B hidden.
    viewer.setAxons(false);
    framedAbout(17.5, 1.5, 0);
    viewer.setAxons(true);
    framedAbout(5, -26, 0);
    // Nothing hidden: every soma and every box.
    viewer.setCellColors({ palette: [null], columnByCell: Uint16Array.of(0, 0, 0) });
    framedAbout(235, -15, 0);
  });

  it('frames all of a pack that keeps no boxes on a reset over the somas, with cells hidden', () => {
    const { viewer, inner } = make();
    viewer.setSomas(somas());
    viewer.setData({ ...chunked(), populations: somas().populations });
    viewer.setCellColors(HIDE_B);
    viewer.resetView();
    const middle = new THREE.Vector3(5, 12.5, 0).add(inner.uniforms.uShift.value);
    expect(rounded(inner.controls.target.toArray())).toEqual(rounded(middle.toArray()));
  });

  it('picks with the same quads', async () => {
    const { viewer, inner } = make();
    viewer.setData(chunked());
    frames(inner);
    await readAll(inner);

    const picked = inner.ids.children.find(
      (mesh) => mesh instanceof THREE.Mesh && mesh.geometry === segmentsOf(inner).geometry
    );
    expect(picked?.visible).toBe(true);
  });

  describe('of a frame that saw through', () => {
    async function drawn() {
      const made = make();
      made.viewer.setData(chunked());
      frames(made.inner);
      await readAll(made.inner);
      return { ...made, stream: made.inner.layer.detailed.stream };
    }

    it('takes no marks, and those of the next frame', async () => {
      const { inner, stream } = await drawn();
      const see = vi.spyOn(stream, 'see');
      const read = (rest: number) => ({
        tested: 0,
        kept: 0,
        drawn: 0,
        marked: new Uint32Array(1),
        rest,
        clamped: false,
      });
      inner.tellCulled(read(SEES_THROUGH));
      expect(see).not.toHaveBeenCalled();
      inner.tellCulled(read(stream.rest));
      expect(see).toHaveBeenCalledOnce();
    });

    it('asks for one more frame at rest, none while moving or where nothing culls', async () => {
      const { viewer, inner, stream } = await drawn();
      const frameRest = vi.spyOn(stream, 'frameRest').mockReturnValue(SEES_THROUGH);
      const asked = (moving: boolean) => {
        inner.dirty = false;
        expect(inner.restOf(moving)).toBe(SEES_THROUGH);
        return inner.dirty;
      };
      expect(asked(false)).toBe(true);
      expect(asked(true)).toBe(false);

      viewer.setDetailRules({ culling: false });
      frameRest.mockClear();
      inner.dirty = false;
      expect(inner.restOf(false)).toBe(stream.rest);
      expect(inner.restOf(true)).toBe(-1);
      expect(frameRest).not.toHaveBeenCalled();
      expect(inner.dirty).toBe(false);

      frameRest.mockReturnValue(stream.rest);
      viewer.setDetailRules({ culling: true });
      inner.dirty = false;
      inner.restOf(false);
      expect(inner.dirty).toBe(false);
    });

    it('takes no marks from the first frame tested once culling is back, a box placed while it was off', async () => {
      const { viewer, inner, stream } = await drawn();
      const see = vi.spyOn(stream, 'see');
      viewer.setDetailRules({ culling: false });
      inner.restOf(false);
      viewer.setDetailRules({ culling: true });

      const read = (rest: number) => ({
        tested: 0,
        kept: 0,
        drawn: 0,
        marked: new Uint32Array(1),
        rest,
        clamped: false,
      });
      const first = inner.restOf(false);
      expect(first).toBe(SEES_THROUGH);
      inner.tellCulled(read(first));
      expect(see).not.toHaveBeenCalled();

      const next = inner.restOf(false);
      expect(next).toBe(stream.rest);
      inner.tellCulled(read(next));
      expect(see).toHaveBeenCalledOnce();
    });
  });

  it('draws again after a frame that drew part of what it saw, and gives up, saying so, after 30 on end', async () => {
    vi.useFakeTimers({ toFake: ['performance'] });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { viewer, inner } = make();
    viewer.setData(chunked());
    frames(inner);
    await readAll(inner);
    const { stream } = inner.layer.detailed;
    const asked = (clamped: boolean) => {
      inner.dirty = false;
      inner.tellCulled({
        tested: 0,
        kept: 0,
        drawn: 0,
        marked: new Uint32Array(1),
        rest: stream.rest,
        clamped,
      });
      return inner.dirty;
    };
    expect(asked(false)).toBe(false);
    for (let frame = 0; frame < 30; frame++) expect(asked(true)).toBe(true);
    expect(warn).not.toHaveBeenCalled();
    expect(asked(true)).toBe(false);
    expect(asked(true)).toBe(false);
    expect(warn).toHaveBeenCalledOnce();

    expect(asked(false)).toBe(false);
    expect(asked(true)).toBe(true);
    warn.mockRestore();
    vi.useRealTimers();
  });

  it('counts a frame drawn in part a second after the last as the first of its own', async () => {
    vi.useFakeTimers({ toFake: ['performance'] });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { viewer, inner } = make();
    viewer.setData(chunked());
    frames(inner);
    await readAll(inner);
    const { stream } = inner.layer.detailed;
    const asked = () => {
      inner.dirty = false;
      inner.tellCulled({
        tested: 0,
        kept: 0,
        drawn: 0,
        marked: new Uint32Array(1),
        rest: stream.rest,
        clamped: true,
      });
      return inner.dirty;
    };
    for (let frame = 0; frame < 31; frame++) asked();
    expect(asked()).toBe(false);
    vi.advanceTimersByTime(1500);
    expect(asked()).toBe(true);
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
    vi.useRealTimers();
  });

  it('takes no marks of a frame that drew part of what it saw', async () => {
    const { viewer, inner } = make();
    viewer.setData(chunked());
    frames(inner);
    await readAll(inner);
    const { stream } = inner.layer.detailed;
    const see = vi.spyOn(stream, 'see');
    const read = (clamped: boolean) => ({
      tested: 0,
      kept: 0,
      drawn: 0,
      marked: new Uint32Array(1),
      rest: stream.rest,
      clamped,
    });
    inner.tellCulled(read(true));
    expect(see).not.toHaveBeenCalled();
    inner.tellCulled(read(false));
    expect(see).toHaveBeenCalledOnce();
  });

  it('takes the read of a frame drawn in part as it is once 30 on end were each followed by another', async () => {
    vi.useFakeTimers({ toFake: ['performance'] });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { viewer, inner } = make();
    const told = vi.fn();
    viewer.onDetail(told);
    viewer.setData(chunked());
    frames(inner);
    await readAll(inner);
    const { stream } = inner.layer.detailed;
    const see = vi.spyOn(stream, 'see');
    const read = (clamped: boolean) => ({
      tested: 9,
      kept: 5,
      drawn: 4,
      marked: new Uint32Array(1),
      rest: stream.rest,
      clamped,
    });
    for (let frame = 0; frame < 30; frame++) inner.tellCulled(read(true));
    expect(see).not.toHaveBeenCalled();

    inner.tellCulled(read(true));
    expect(see).toHaveBeenCalledOnce();
    expect(told.mock.lastCall?.[0].culled).toEqual({ tested: 9, kept: 5, drawn: 4, boxes: 0 });
    inner.tellCulled(read(true));
    expect(see).toHaveBeenCalledTimes(2);

    // A frame that drew all it saw starts the count again.
    inner.tellCulled(read(false));
    inner.tellCulled(read(true));
    expect(see).toHaveBeenCalledTimes(3);
    warn.mockRestore();
    vi.useRealTimers();
  });

  it('tells what it draws, the rules included, and null once the morphologies go', async () => {
    const { viewer, inner } = make();
    const told = vi.fn();
    viewer.onDetail(told);
    expect(told).toHaveBeenLastCalledWith(null);
    viewer.setData(chunked());
    frames(inner);
    await readAll(inner);

    const detail = told.mock.lastCall?.[0];
    // WebGL 2 culls nothing, whatever the rule.
    expect(detail).toMatchObject({
      budget: 2_000_000,
      pixels: 2,
      culling: true,
      culled: null,
      leftOut: 0,
    });
    expect(detail.drawn).toBeGreaterThan(0);
    expect(detail.drawn).toBe(detail.wanted);
    expect(
      detail.levels
        .map(({ boxes }: { boxes: number }) => boxes)
        .reduce((a: number, b: number) => a + b)
    ).toBe(2);
    viewer.setDetailRules({ culling: false });
    expect(told.mock.lastCall?.[0]).toMatchObject({ culling: false, culled: null });
    viewer.setData(null);
    expect(told).toHaveBeenLastCalledWith(null);
  });

  it('holds the budget it is told: no box while even the coarsest of those in view is over it, all once it is not', async () => {
    const { viewer, inner } = make();
    const told = vi.fn();
    viewer.onDetail(told);
    viewer.setData(chunked());
    // Each box takes a block of room at every level.
    viewer.setDetailRules({ budget: 2 * BLOCK - 1 });
    frames(inner);
    await readAll(inner);

    expect(told.mock.lastCall?.[0]).toMatchObject({
      budget: 2 * BLOCK - 1,
      drawn: 0,
      wanted: 2 * COUNTS[2],
      leftOut: 2,
    });
    expect(segmentsOf(inner).geometry.instanceCount).toBe(0);

    viewer.setDetailRules({ budget: 2 * BLOCK });
    frames(inner);
    await readAll(inner);
    const detail = told.mock.lastCall?.[0];
    expect(detail).toMatchObject({ leftOut: 0 });
    expect(detail.drawn).toBeGreaterThan(0);
    expect(detail.drawn).toBe(detail.wanted);
    expect(segmentsOf(inner).geometry.instanceCount).toBe(2 * BLOCK);
  });

  it('makes its arena again for a larger budget than it holds, reading its boxes again, and not for a smaller one', async () => {
    const { viewer, inner } = make();
    const told = vi.fn();
    viewer.onDetail(told);
    viewer.setDetailRules({ budget: BLOCK });
    viewer.setData(chunked());
    frames(inner);
    await readAll(inner);
    expect(told.mock.lastCall?.[0]).toMatchObject({ drawn: 0, leftOut: 2 });
    const was = segmentsOf(inner).geometry;
    const disposed = vi.fn();
    was.addEventListener('dispose', disposed);

    viewer.setDetailRules({ budget: 2 * BLOCK });
    const { geometry } = segmentsOf(inner);
    expect(geometry).not.toBe(was);
    expect(geometry.getAttribute('aCell')).toBeDefined();
    expect(disposed).toHaveBeenCalledOnce();
    expect(inner.ids.children.some((mesh) => (mesh as Quads).geometry === geometry)).toBe(true);
    frames(inner);
    expect(reads).toHaveLength(1);
    await readAll(inner);
    expect(told.mock.lastCall?.[0]).toMatchObject({ budget: 2 * BLOCK, leftOut: 0 });
    expect(geometry.instanceCount).toBe(2 * BLOCK);

    viewer.setDetailRules({ budget: BLOCK });
    expect(segmentsOf(inner).geometry).toBe(geometry);
  });

  it("made again without its base where it may keep none, its boxes read again, the next pack's too", async () => {
    const { viewer, inner } = make();
    // The arena's arrays uploaded elsewhere, as on WebGPU, with room for a base.
    const { segment, ids } = inner.materials;
    vi.spyOn(inner, 'arenaDrawing').mockReturnValue({
      uploadsOf: () => ({ upload: vi.fn(), dispose: vi.fn() }),
      segment,
      ids: ids.segment,
      quads: [],
    });
    inner.baseUpTo = 1_000_000;
    const told = vi.fn();
    viewer.onDetail(told);
    viewer.setData(chunked());
    frames(inner);
    await readAll(inner);
    expect(told.mock.lastCall?.[0]).toMatchObject({ base: true });
    const was = segmentsOf(inner).geometry;

    // As WebGPU's view has it once the device runs out of memory for the arena.
    inner.baseUpTo = 0;
    expect(inner.refitArena()).toBe(true);
    const { geometry } = segmentsOf(inner);
    expect(geometry).not.toBe(was);
    expect(told.mock.lastCall?.[0]).toMatchObject({ base: false, drawn: 0 });
    reads.length = 0;
    frames(inner);
    expect(reads).toHaveLength(1);
    await readAll(inner);
    expect(told.mock.lastCall?.[0]).toMatchObject({ base: false, leftOut: 0 });
    expect(geometry.instanceCount).toBeGreaterThan(0);

    // None kept to drop: WebGPU's view gives out.
    expect(inner.refitArena()).toBe(false);
    viewer.setData(chunked());
    expect(told.mock.lastCall?.[0]).toMatchObject({ base: false });
  });

  it('places nothing of a read that ends after the morphologies are gone', async () => {
    const { viewer, inner } = make();
    viewer.setData(chunked());
    frames(inner);
    const segments = segmentsOf(inner);
    viewer.setData(null);
    await readAll(inner);

    expect(segments.geometry.instanceCount).toBe(0);
  });
});

describe("the circuit viewer's nudge", () => {
  let now = 0;
  beforeEach(() => {
    now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
  });
  afterEach(() => vi.mocked(performance.now).mockRestore());
  const turnAt = (inner: Internals, ms: number) => {
    now = 1000 + ms;
    return frames(inner);
  };

  it('zooms in by a sine’s hump of 6% over 0.9 s, and ends where it began, a frame a turn', () => {
    const { viewer, inner } = make();
    viewer.setSomas(somas());
    frames(inner);
    viewer.setZoom(2);
    viewer.nudge();
    viewer.nudge();
    expect(turnAt(inner, 450)).toBe(1);
    expect(viewer.zoom).toBeCloseTo(2 * 1.06, 6);
    expect(turnAt(inner, 225)).toBe(1);
    expect(viewer.zoom).toBeCloseTo(2 * (1 + 0.06 * Math.SQRT1_2), 6);
    turnAt(inner, 900);
    expect(viewer.zoom).toBe(2);
    expect(turnAt(inner, 1000)).toBe(0);
  });

  it('ends at once where the user zooms or takes the view', () => {
    const { viewer, inner } = make();
    viewer.setSomas(somas());
    viewer.nudge();
    turnAt(inner, 100);
    viewer.setZoom(3);
    turnAt(inner, 200);
    expect(viewer.zoom).toBe(3);

    viewer.nudge();
    turnAt(inner, 300);
    const zoom = viewer.zoom;
    gesture(inner);
    turnAt(inner, 400);
    expect(viewer.zoom).toBe(zoom);
  });
});

describe("the circuit viewer's dendrogram", () => {
  let now = 0;
  beforeEach(() => {
    now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
  });
  afterEach(() => vi.mocked(performance.now).mockRestore());
  const turnAt = (inner: Internals, ms: number) => {
    now = 1000 + ms;
    return frames(inner);
  };
  const charted = () => neuron(true);
  /** A view of them as the page opens one: the somas, then the morphologies in their place, framed on them. */
  const opened = () => {
    const made = make();
    const data = charted();
    made.viewer.setSomas(twoCells());
    made.viewer.setData(data, true);
    return { ...made, data };
  };
  const facing = new THREE.Quaternion();
  /** The view turned to look along x, a quarter turn from facing the chart. */
  const sideways = (viewer: CircuitMorphologyViewer, inner: Internals) => {
    viewer.viewAlong(0, 1);
    turnAt(inner, 400);
  };
  const chartOf = (data: CircuitMorphologyData) => {
    const bounds = data.chart?.bounds;
    if (!bounds) throw new Error('no chart');
    return bounds;
  };
  /** The middle of `box`, where the view draws it. */
  const middleOf = (inner: Internals, { min, max }: { min: number[]; max: number[] }) =>
    new THREE.Vector3(...min)
      .add(new THREE.Vector3(...max))
      .multiplyScalar(0.5)
      .add(inner.uniforms.uShift.value);
  const mixOf = (inner: Internals) => inner.uniforms.uMix.value;
  const framesOn = (inner: Internals, box: { min: number[]; max: number[] }) =>
    expectClose(inner.controls.target, middleOf(inner, box));

  it('draws the dendrogram beside the morphology, and the morphology itself again where none was charted', () => {
    const { viewer, inner } = make();
    const data = charted();
    viewer.setData(data);
    const { geometry } = segmentsOf(inner);
    const chartA = geometry.getAttribute('aChartA') as THREE.InterleavedBufferAttribute;
    expect(chartA.data.array).toBe(data.chart?.segments);
    expect([
      chartA.offset,
      (geometry.getAttribute('aChartB') as THREE.InterleavedBufferAttribute).offset,
    ]).toEqual([0, 4]);
    expect(Array.from(somasOf(inner).geometry.getAttribute('aSomaChart').array)).toEqual(
      Array.from(data.chart?.somas ?? [])
    );

    viewer.setData(neuron());
    const plain = segmentsOf(inner).geometry;
    expect((plain.getAttribute('aChartA') as THREE.InterleavedBufferAttribute).data).toBe(
      (plain.getAttribute('aA') as THREE.InterleavedBufferAttribute).data
    );
  });

  it('gives the somas their dendrogram in an attribute of its own, charted or not', () => {
    const { viewer, inner } = make();
    for (const data of [neuron(), charted()]) {
      viewer.setData(data);
      const { geometry } = somasOf(inner);
      expect(geometry.getAttribute('aSomaChart')).not.toBe(geometry.getAttribute('aSoma'));
    }
    const { geometry } = somasOf(inner);
    expect(Array.from(geometry.getAttribute('aSomaChart').array)).not.toEqual(
      Array.from(geometry.getAttribute('aSoma').array)
    );
  });

  it('morphs into it over 0.6 s, eased in and out, the camera moving with it to face the chart, and back', () => {
    const { viewer, inner, data } = opened();
    sideways(viewer, inner);
    const side = { turn: inner.camera.quaternion.clone(), target: inner.controls.target.clone() };
    expect(side.turn.angleTo(facing)).toBeCloseTo(Math.PI / 2, 6);
    const controls = inner.controls as unknown as { enableRotate: boolean };

    now = 1000;
    viewer.setDendrogram(true);
    expect(controls.enableRotate).toBe(false);
    turnAt(inner, 150);
    expect(mixOf(inner)).toBeCloseTo(4 * 0.25 ** 3, 6);
    turnAt(inner, 300);
    expect(mixOf(inner)).toBeCloseTo(0.5, 6);
    expect(inner.camera.quaternion.angleTo(facing)).toBeCloseTo(Math.PI / 4, 4);
    turnAt(inner, 600);
    expect(mixOf(inner)).toBe(1);
    expect(inner.camera.quaternion.angleTo(facing)).toBeLessThan(1e-6);
    framesOn(inner, chartOf(data));
    turnAt(inner, 700);
    expect(turnAt(inner, 800)).toBe(0);

    viewer.setDendrogram(false);
    expect(controls.enableRotate).toBe(true);
    turnAt(inner, 1100);
    expect(mixOf(inner)).toBeCloseTo(0.5, 6);
    turnAt(inner, 1400);
    expect(mixOf(inner)).toBe(0);
    expect(inner.camera.quaternion.angleTo(side.turn)).toBeLessThan(1e-6);
    expectClose(inner.controls.target, side.target);
  });

  it('frames the cells alone, not the dendrogram it does not show', () => {
    const { inner, data } = opened();
    expect(middleOf(inner, chartOf(data)).distanceTo(middleOf(inner, data.bounds))).toBeGreaterThan(
      1
    );
    framesOn(inner, data.bounds);
  });

  it('faces the chart at once where a gesture comes on the way in, and stops where it comes on the way out', () => {
    const { viewer, inner } = opened();
    sideways(viewer, inner);
    now = 1000;
    viewer.setDendrogram(true);
    turnAt(inner, 300);
    gesture(inner);
    expect(inner.camera.quaternion.angleTo(facing)).toBeLessThan(1e-6);
    turnAt(inner, 600);
    expect(mixOf(inner)).toBe(1);
    expect(inner.camera.quaternion.angleTo(facing)).toBeLessThan(1e-6);

    viewer.setDendrogram(false);
    turnAt(inner, 900);
    const halfway = inner.camera.quaternion.clone();
    expect(halfway.angleTo(facing)).toBeCloseTo(Math.PI / 4, 4);
    gesture(inner);
    turnAt(inner, 1200);
    expect(mixOf(inner)).toBe(0);
    expect(inner.camera.quaternion.angleTo(halfway)).toBeLessThan(1e-6);
  });

  it('hands the view to a zoom or a turn to an axis asked on the way, as to a gesture', () => {
    const { viewer, inner } = opened();
    sideways(viewer, inner);
    now = 1000;
    viewer.setDendrogram(true);
    turnAt(inner, 300);
    viewer.setZoom(2);
    expect(inner.camera.quaternion.angleTo(facing)).toBeLessThan(1e-6);
    turnAt(inner, 600);
    expect(viewer.zoom).toBe(2);

    viewer.setDendrogram(false);
    turnAt(inner, 900);
    viewer.viewAlong(1, 1);
    turnAt(inner, 1300);
    turnAt(inner, 1600);
    expect(mixOf(inner)).toBe(0);
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(inner.camera.quaternion);
    expect(Math.abs(forward.y)).toBeCloseTo(1, 6);
  });

  it('glides in perspective too, framing the chart as a reset would, and back to the side view', () => {
    const { viewer, inner, data } = opened();
    viewer.setProjection('perspective');
    sideways(viewer, inner);
    const side = { turn: inner.camera.quaternion.clone(), at: inner.camera.position.clone() };
    now = 1000;
    viewer.setDendrogram(true);
    turnAt(inner, 600);
    expect(inner.camera.quaternion.angleTo(facing)).toBeLessThan(1e-6);
    framesOn(inner, chartOf(data));
    const at = inner.camera.position.clone();
    viewer.resetView();
    expectClose(inner.camera.position, at);

    viewer.setDendrogram(false);
    turnAt(inner, 1200);
    expect(inner.camera.quaternion.angleTo(side.turn)).toBeLessThan(1e-6);
    expectClose(inner.camera.position, side.at);
  });

  it('frames the cells on the way back where the projection changed while the dendrogram was open', () => {
    const { viewer, inner, data } = opened();
    sideways(viewer, inner);
    now = 1000;
    viewer.setDendrogram(true);
    turnAt(inner, 600);
    viewer.setProjection('perspective');
    viewer.setDendrogram(false);
    turnAt(inner, 1200);
    expect(inner.camera.quaternion.angleTo(facing)).toBeLessThan(1e-6);
    framesOn(inner, data.bounds);
    const at = inner.camera.position.clone();
    viewer.resetView();
    expectClose(inner.camera.position, at);
  });

  it('frames the cells as they are on the way back, where the view had not moved from its framing', () => {
    const { viewer, inner, data } = opened();
    now = 1000;
    viewer.setDendrogram(true);
    turnAt(inner, 600);
    const larger = NEURON.map((section) => ({
      ...section,
      points: section.points.map(([x, y, z]) => [2 * x, 2 * y, z]),
    })) as Sections;
    const grown = placeTrees(
      { somas: twoCells(), orientations: null },
      [null, treeOf(larger, { axons: true, chart: true })],
      [0, 0, 0]
    );
    expect(middleOf(inner, grown.bounds).distanceTo(middleOf(inner, data.bounds))).toBeGreaterThan(
      1
    );
    viewer.setData(grown, true);
    viewer.setDendrogram(false);
    turnAt(inner, 1200);
    framesOn(inner, grown.bounds);
  });

  it('forgets the view it was opened from once it closes without a chart', () => {
    const { viewer, inner } = opened();
    sideways(viewer, inner);
    now = 1000;
    viewer.setDendrogram(true);
    turnAt(inner, 600);
    viewer.setData(neuron());
    viewer.setDendrogram(false);
    turnAt(inner, 1200);
    viewer.setData(charted());
    const turn = inner.camera.quaternion.clone();
    viewer.setDendrogram(true);
    turnAt(inner, 1800);
    viewer.setDendrogram(false);
    turnAt(inner, 2400);
    expect(inner.camera.quaternion.angleTo(turn)).toBeLessThan(1e-6);
  });

  it('frames the dendrograms of the cells shown alone', () => {
    const { viewer, inner, data } = opened();
    const { chart } = data;
    if (!chart) throw new Error('no chart');
    viewer.setCellColors({ palette: [null, false], columnByCell: Uint16Array.of(1, 0) });
    now = 1000;
    viewer.setDendrogram(true);
    turnAt(inner, 600);
    const drawn = morphologiesExtent(
      { ...chart, segmentCells: data.segmentCells },
      (cell) => cell === 1
    );
    if (!drawn) throw new Error('nothing drawn');
    expect(middleOf(inner, drawn).distanceTo(middleOf(inner, chart.bounds))).toBeGreaterThan(1);
    framesOn(inner, drawn);
  });

  it('opened on the dendrogram before it is charted, faces the eye, then frames the chart', () => {
    const { viewer, inner } = make();
    const data = charted();
    viewer.setSomas(twoCells());
    sideways(viewer, inner);
    expect(inner.camera.quaternion.angleTo(facing)).toBeCloseTo(Math.PI / 2, 6);
    viewer.setDendrogram(true);
    expect(inner.camera.quaternion.angleTo(facing)).toBeLessThan(1e-6);
    viewer.setData(data, true);
    framesOn(inner, chartOf(data));
  });

  it('opened on the dendrogram, frames it, and frames the cells on the way back', () => {
    const { viewer, inner } = make();
    const data = charted();
    viewer.setSomas(twoCells());
    viewer.setDendrogram(true);
    viewer.setData(data, true);
    framesOn(inner, chartOf(data));
    turnAt(inner, 600);
    viewer.setDendrogram(false);
    turnAt(inner, 1200);
    expect(mixOf(inner)).toBe(0);
    framesOn(inner, data.bounds);
  });

  it('takes the markers along, on the same share of the same segment', () => {
    const { viewer, inner } = make();
    const data = charted();
    viewer.setData(data);
    viewer.setLocationMarkers([{ cell: 1, sonataId: 1, offset: 0.5, color: '#ff0000' }]);
    const contact = () =>
      rounded((inner.markerDots as Quads).geometry.getAttribute('aContact').array);
    expect(contact()).toEqual([110.3, 0.4, 10]);
    viewer.setDendrogram(true);
    turnAt(inner, 600);
    const section = data.trees?.morphologies[1]?.sections[1];
    if (!section) throw new Error('no section 1');
    expect(contact()).toEqual(rounded(pointAtOffset(data, 1, section, 0.5, 1) ?? []));
    expect(contact()).not.toEqual([110.3, 0.4, 10]);
  });
});

describe("the circuit viewer's zoom", () => {
  it('is the orthographic camera’s, 1 as a reset frames it, and is told to the pixel scale’s listeners', () => {
    const { viewer, inner } = make();
    viewer.setSomas(somas());
    const scale = viewer.currentPixelScale as number;
    const heard = vi.fn();
    viewer.onPixelScaleChange(heard);
    frames(inner);
    viewer.setZoom(4);
    expect(viewer.zoom).toBe(4);
    expect((inner.camera as THREE.OrthographicCamera).zoom).toBe(4);
    expect(heard).toHaveBeenCalledExactlyOnceWith(scale / 4);
    expect(frames(inner)).toBe(1);
    viewer.setZoom(4);
    expect(heard).toHaveBeenCalledTimes(1);
    viewer.resetView();
    expect(viewer.zoom).toBe(1);
  });
});

/** A soma at (0, 0, 10), a basal dendrite out of it 9 µm long in two segments, and a child of it 10 µm long. */
const NEURON: Sections = [
  {
    id: 'soma',
    sonata_section_id: 0,
    parent_id: null,
    type: SectionType.Soma,
    points: [[0, 0, 10]],
    radii: [6],
  },
  {
    id: '0',
    sonata_section_id: 1,
    parent_id: 'soma',
    type: SectionType.BasalDendrite,
    points: [
      [6, 0, 10],
      [10, 0, 10],
      [13, 4, 10],
    ],
    radii: [2, 1.5, 1],
  },
  {
    id: '1',
    sonata_section_id: 2,
    parent_id: '0',
    type: SectionType.BasalDendrite,
    points: [
      [13, 4, 10],
      [13, 14, 10],
    ],
    radii: [0.8, 0.5],
  },
];

/** The somas of a cell with no morphology and of that neuron, 100 µm along x. */
const twoCells = () => ({
  positions: Float32Array.of(0, 50, 0, 100, 0, 0),
  populations: [{ name: 'A', cells: 2 }],
});

/** A cell with no morphology, then that neuron, unturned, 100 µm along x, around the origin; with `chart`, charted. */
const neuron = (chart = false) =>
  placeTrees(
    { somas: twoCells(), orientations: null },
    [null, treeOf(NEURON, { axons: true, chart })],
    [0, 0, 0]
  );

/** A gesture on the view, begun and ended. */
function gesture(inner: Internals): void {
  const controls = inner.controls as unknown as THREE.EventDispatcher<{
    start: object;
    end: object;
  }>;
  controls.dispatchEvent({ type: 'start' });
  controls.dispatchEvent({ type: 'end' });
}

/** Where the view draws a point of its frame, in CSS pixels. */
function onScreen(inner: Internals, at: [number, number, number]): [number, number] {
  inner.camera.updateMatrixWorld();
  const p = new THREE.Vector3(...at).project(inner.camera);
  return [((p.x + 1) / 2) * 400, ((1 - p.y) / 2) * 300];
}

/** The pick's pixels with `n` drawn in the middle one of 9 by 9, as the pass draws numbers: n and one. */
function drawn(inner: Internals, n: number) {
  inner.renderer.readRenderTargetPixelsAsync.mockImplementation(
    async (_target, _x, _y, _w, _h, pixels: Uint8Array) => {
      new DataView(pixels.buffer).setUint32(4 * (4 * 9 + 4), n + 1, true);
      return pixels;
    }
  );
}

describe('the pick of a section', () => {
  it('finds the section and the offset under a point, from the segments drawn in their numbers', async () => {
    const { viewer, inner } = make();
    viewer.setData(neuron());
    expect(inner.spots.children).toHaveLength(2);
    expect(inner.spotUniforms.uSegments.value).toBe(4);
    const scenes: THREE.Scene[] = [];
    inner.renderer.render.mockImplementation((scene: THREE.Scene) => scenes.push(scene));
    drawn(inner, 2);
    // 0.4 of the way along the dendrite's second segment, 6 µm into its 9.
    const [x, y] = onScreen(inner, [111.2, 1.6, 10]);
    const spot = await viewer.pickSection(x, y);
    expect(scenes).toEqual([inner.spots]);
    expect(spot).toEqual({
      cell: 1,
      sonataId: 1,
      type: SectionType.BasalDendrite,
      offset: expect.closeTo(6 / 9, 3),
      screen: { x: expect.closeTo(x / 400, 3), y: expect.closeTo(y / 300, 3) },
    });
  });

  it("finds the soma's section halfway along, on the soma, which the pass numbers after the segments", async () => {
    const { viewer, inner } = make();
    viewer.setData(neuron());
    drawn(inner, 4 + 1);
    const [x, y] = onScreen(inner, [100, 0, 10]);
    await expect(viewer.pickSection(x + 3, y)).resolves.toEqual({
      cell: 1,
      sonataId: 0,
      type: SectionType.Soma,
      offset: 0.5,
      screen: { x: expect.closeTo(x / 400, 3), y: expect.closeTo(y / 300, 3) },
    });
  });

  it('finds none on a cell drawn as its soma alone, nor where nothing is drawn', async () => {
    const { viewer, inner } = make();
    viewer.setData(neuron());
    drawn(inner, 4 + 0);
    await expect(viewer.pickSection(10, 10)).resolves.toBeNull();
    drawn(inner, -1);
    await expect(viewer.pickSection(10, 10)).resolves.toBeNull();
  });

  it('tells the cell from the same read, a soma alone too, where the morphologies were read whole', async () => {
    const { viewer, inner } = make();
    viewer.setData(neuron());
    const scenes: THREE.Scene[] = [];
    inner.renderer.render.mockImplementation((scene: THREE.Scene) => scenes.push(scene));
    drawn(inner, 2);
    const [x, y] = onScreen(inner, [111.2, 1.6, 10]);
    const [cell, spot] = await Promise.all([viewer.pick(x, y), viewer.pickSection(x, y)]);
    expect([cell, spot?.cell]).toEqual([1, 1]);
    expect(scenes).toEqual([inner.spots]);
    expect(inner.renderer.readRenderTargetPixelsAsync).toHaveBeenCalledTimes(1);
    // Asked again, it reads again: the view may have moved since.
    drawn(inner, 4 + 0);
    await expect(viewer.pick(x, y)).resolves.toBe(0);
    expect(inner.renderer.readRenderTargetPixelsAsync).toHaveBeenCalledTimes(2);
  });

  it('finds none, drawing nothing, of morphologies not read whole', async () => {
    const { viewer, inner } = make();
    viewer.setData(circuit());
    expect(inner.spots.children).toHaveLength(0);
    inner.renderer.render.mockClear();
    await expect(viewer.pickSection(10, 10)).resolves.toBeNull();
    expect(inner.renderer.render).not.toHaveBeenCalled();
  });
});

describe('the markers of morphology locations', () => {
  const MARKER = { cell: 1, sonataId: 1, offset: 6 / 9, color: '#ff0000' };

  it('mark a location where its section puts it, after the electrodes and over them, and are found there', () => {
    const { viewer, inner } = make();
    viewer.setData(neuron());
    viewer.setLocationMarkers([MARKER, { ...MARKER, sonataId: 9 }, { ...MARKER, cell: 0 }]);
    const dots = inner.markerDots as Quads;
    expect(dots.renderOrder).toBe(2);
    expect((dots.material as THREE.ShaderMaterial).depthTest).toBe(false);
    expect(dots.geometry.instanceCount).toBe(1);
    expect(rounded(dots.geometry.getAttribute('aContact').array.slice(0, 3))).toEqual([
      111.2, 1.6, 10,
    ]);
    expect(rounded(dots.geometry.getAttribute('aLook').array.slice(0, 4))).toEqual([1, 0, 0, 1]);

    const [x, y] = onScreen(inner, [111.2, 1.6, 10]);
    expect(viewer.markerAt(x + 6, y)).toEqual({
      index: 0,
      type: SectionType.BasalDendrite,
      screen: { x: expect.closeTo(x / 400, 3), y: expect.closeTo(y / 300, 3) },
      visible: true,
    });
    expect(viewer.markerAt(x + 10, y)).toBeNull();
  });

  it("wait for their cell's morphology, and tell where they are after every frame", () => {
    const { viewer, inner } = make();
    const heard = vi.fn();
    viewer.onMarkersOnScreen(heard);
    viewer.setLocationMarkers([MARKER]);
    expect(frames(inner)).toBe(1);
    expect(heard).toHaveBeenLastCalledWith([null]);

    viewer.setData(neuron());
    frames(inner);
    const [x, y] = onScreen(inner, [111.2, 1.6, 10]);
    expect(heard).toHaveBeenLastCalledWith([
      {
        type: SectionType.BasalDendrite,
        screen: { x: expect.closeTo(x / 400, 3), y: expect.closeTo(y / 300, 3) },
        visible: true,
      },
    ]);
    viewer.setData(null);
    expect(inner.markerDots?.visible).toBe(false);
  });

  it('tell where they are only where that changed, of none once till there are some', () => {
    const { viewer, inner } = make();
    const heard = vi.fn();
    viewer.onMarkersOnScreen(heard);
    frames(inner);
    expect(heard).toHaveBeenCalledExactlyOnceWith([]);
    viewer.setData(neuron());
    frames(inner);
    expect(heard).toHaveBeenCalledTimes(1);
    viewer.setLocationMarkers([MARKER]);
    frames(inner);
    expect(heard).toHaveBeenCalledTimes(2);
    // A frame that moved nothing.
    viewer.setHighlight(0);
    expect(frames(inner)).toBe(1);
    expect(heard).toHaveBeenCalledTimes(2);
    viewer.setLocationMarkers([]);
    frames(inner);
    expect(heard).toHaveBeenLastCalledWith([]);
    viewer.setZoom(2);
    frames(inner);
    expect(heard).toHaveBeenCalledTimes(3);
  });

  it('are as large as told, a frame drawn only where one is on show', () => {
    const { viewer, inner } = make();
    frames(inner);
    viewer.setLocationMarkerRadius(5);
    expect(inner.markerUniforms.uRadius.value).toBe(5);
    expect(frames(inner)).toBe(0);
    viewer.setData(neuron());
    viewer.setLocationMarkers([MARKER]);
    frames(inner);
    viewer.setLocationMarkerRadius(4);
    expect(frames(inner)).toBe(1);
  });
});
