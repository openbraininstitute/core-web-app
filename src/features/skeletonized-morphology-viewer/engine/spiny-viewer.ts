import * as THREE from 'three';
import { LineMaterial, type LineMaterialParameters } from 'three/addons/lines/LineMaterial.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { match, P } from 'ts-pattern';

import { clicks } from '@/features/circuit-viewer/morphologies/pointer';
import { SWC_SOMA } from '@/features/entities/cell-morphology/morpho-viewer/engine/swc';
import {
  EmMeshLayer,
  type IFullCallbacks,
  releaseArray,
} from '@/features/entities/em-cell-mesh/viewer/engine/em-mesh-layer';
import { distanceFor, halfHeightAt } from '@/features/viewer-3d/engine/camera';
import { type Axis, orientationFrom, type Sign } from '@/features/viewer-3d/engine/gizmo';
import { backgroundStops } from '@/features/viewer-3d/engine/looks';
import { cellNearMiddle, inView } from '@/features/viewer-3d/engine/pick';
import { followScreenUp } from '@/features/viewer-3d/engine/rotation';
import { FOV } from '@/features/viewer-3d/engine/scene-view';
import {
  AO_SCALE,
  aoRadius,
  configureGtao,
  SceneViewer,
} from '@/features/viewer-3d/engine/scene-viewer';
import { logError } from '@/utils/logger';

import {
  arborColour,
  ColourBy,
  DEFAULT_PALETTES,
  DOT_COLORS,
  DotKind,
  HitKind,
  InnerKind,
  leavesSpineFocus,
  MorphologyMode,
  markedSection,
  SECTION_HIGHLIGHT,
  spineCutKeep,
  spineFrameHalf,
} from '../helpers';
import { isPackGone, tableColumn } from '../pack/format';
import { packNormals } from '../pack/view';
import {
  dotMaterial,
  innerMaterial,
  pointMaterial,
  sectionPickMaterial,
  shellDepth,
  shellMaterial,
  somaPickMaterial,
  spinePickMaterial,
} from './materials';
import {
  Alpha,
  ArborState,
  arborRgb,
  arborStates,
  decodePick,
  frameRows,
  moveSectionGlow,
  moveSpineGlow,
  paintSections,
  paintSpines,
  STATE_WIDTH,
  spineColours,
} from './paint';

import type { MeshResult } from '@/features/entities/cell-morphology/morpho-viewer/engine/mesher';
import type {
  IEmMeshTarget,
  PackedMesh,
  StandIn,
} from '@/features/entities/em-cell-mesh/viewer/engine/types';
import type {
  TColourBy,
  TDotKind,
  TFullSpine,
  THit,
  TMorphologyMode,
  TPalette,
  TSelection,
  TSharedUniforms,
  TShellUniforms,
  TSpineData,
  TSpinyMorphology,
  TSpinyView,
  TStateTexture,
  TSurface,
  TVec3,
  TVisibility,
} from '../types';

/** The pick's window, device pixels a side. */
const PICK_SIDE = 11;
/** A spine smaller than this on screen, CSS pixels, gives a click to its section. */
const SPINE_PICK_PX = 10;
const LINE_PICK_PX = 6;
const DOT_RADIUS_UM = 0.09;
/** A section's point dots: their share of the gap between points, their largest size and the least gap that shows them (CSS pixels), and their colour. */
const POINT_DOT = { share: 0.25, max: 8, minGap: 4, color: '#141414' } as const;
const SPIN_RAD_PER_S = 0.47;
/** How long the cut around a spine in focus takes to close in and to open out, ms. */
const SPINE_CUT_MS = { in: 500, out: 1000 } as const;
/** Around an arbor, a section and the whole neuron: the share of the view they take, and the least half width, µm. */
const FRAMES = {
  arbor: { margin: 1.12, least: 5 },
  section: { margin: 1.6, least: 2 },
  all: { margin: 1.08, least: 5 },
} as const;
/** A swapped spine stays at full detail until it is this share of the size that swapped it. */
const DETAIL_KEEP = 0.75;
/** Most full-detail triangles drawn at once, and kept decoded for when the camera comes back. */
const DETAIL_BUDGET = 2_000_000;
const DETAIL_CACHE = 6_000_000;
const DETAIL_SETTLE_MS = 150;
const DETAIL_EVERY_MS = 500;
const DETAIL_RETRY_MS = 10_000;
/** CSS pixels across from which a spine is drawn at full detail. */
const DETAIL_PX = 150;
const AO_AMOUNT = 0.8;

/** A surface's geometry; `release`, its positions and normals leave the CPU once uploaded. */
function surfaceGeometry(s: TSurface, release: boolean): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(s.positions, 3);
  const normal = new THREE.BufferAttribute(s.normals, 4, true);
  g.setAttribute('position', position);
  g.setAttribute('normal', normal);
  g.setIndex(new THREE.BufferAttribute(s.indices, 1));
  g.computeBoundingSphere();
  if (release) for (const a of [position, normal]) a.onUpload(releaseArray);
  return g;
}

/** A texture of a texel per item, `channels` bytes each, and its bytes. */
function stateTexture(count: number, channels: 1 | 4): TStateTexture {
  const height = Math.max(1, Math.ceil(count / STATE_WIDTH));
  const data = new Uint8Array(STATE_WIDTH * height * channels);
  const format = channels === 1 ? THREE.RedFormat : THREE.RGBAFormat;
  const texture = new THREE.DataTexture(data, STATE_WIDTH, height, format, THREE.UnsignedByteType);
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.needsUpdate = true;
  return texture as TStateTexture;
}

/** The geometry draws the first `n` indices of its index, which were just written. */
function drawIndex(geometry: THREE.BufferGeometry, n: number): void {
  const index = geometry.index;
  if (!index) return;
  geometry.setDrawRange(0, n);
  index.clearUpdateRanges();
  index.addUpdateRange(0, n);
  index.needsUpdate = true;
}

function placedMesh(geometry: THREE.BufferGeometry, material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}

/** A morphology with spines: centre lines, tube, soma and spines inside the EM mesh, painted from two state textures. */
export class SpinyMorphologyViewer extends SceneViewer implements IEmMeshTarget {
  private readonly inner = new THREE.Group();
  private readonly lines = new THREE.Group();
  private readonly shell = new THREE.Group();
  private readonly shared: TSharedUniforms = {
    tForwardAO: { value: null },
    uAOAmount: { value: 0 },
    uBufferSize: { value: new THREE.Vector2(1, 1) },
    uInnerBias: { value: 0.12 },
    tSpineState: { value: null },
    tSwapped: { value: null },
    tSectionState: { value: null },
  };
  private readonly shellUniforms: TShellUniforms = {
    uColor: { value: new THREE.Color('#6ba5fb') },
    uOpacity: { value: 0.28 },
    uFresnel: { value: 0.6 },
    uPower: { value: 1.6 },
  };
  private readonly shellMaterials = {
    depth: shellDepth(),
    front: shellMaterial(this.shellUniforms),
  };
  private readonly layer: EmMeshLayer;
  private shellCentre: TVec3 | null = null;
  /** The EM mesh's bounds around its centre. */
  private shellBox: THREE.Box3 | null = null;
  private gtao: GTAOPass | null = null;

  private morphology: TSpinyMorphology | null = null;
  private origin: TVec3 = [0, 0, 0];
  /** The morphology's points, x, y, z, in the view's frame. */
  private at = new Float32Array(0);
  private spines: TSpineData | null = null;
  /** A texel a structure row, a spine, and a spine drawn at full detail. */
  private state: { sections: TStateTexture; spines: TStateTexture; swapped: TStateTexture } | null =
    null;
  private spineBase: Uint8Array = new Uint8Array(3);
  private arborState: Uint8Array = new Uint8Array(0);

  private arborLines: LineSegments2[] = [];
  private tube: THREE.Mesh | null = null;
  private tubePick: THREE.Mesh | null = null;
  /** The tube's triangles less the soma's; the drawn index is these less the hidden arbors'. */
  private tubeIndex = new Uint32Array(0);
  private tubeRows: Int32Array = new Int32Array(0);
  private tubeHiddenKey = '';
  private soma: THREE.Mesh | null = null;
  private somaPick: THREE.Mesh | null = null;
  private somaShown = true;
  private spineMeshes: THREE.Mesh[] = [];
  /** Each chunk's triangles, and where each of its spines starts in them; the drawn index is these less the hidden spines'. */
  private chunkIndices: { all: Uint16Array | Uint32Array; starts: Uint32Array; first: number }[] =
    [];
  private spineOff = new Uint8Array(0);
  private readonly spineMaterial: THREE.MeshStandardMaterial;
  private readonly detailMaterial: THREE.MeshStandardMaterial;
  private readonly pointDotSize = { value: 0 };
  /** The selected section's mean gap between points, µm. */
  private pointGap = 0;
  private overlay: { line: LineSegments2 | null; dots: THREE.Points | null } = {
    line: null,
    dots: null,
  };
  private readonly dots: Partial<Record<TDotKind, THREE.Points>> = {};
  private readonly dotSize = { value: 4 };

  private readonly pickScene = new THREE.Scene();
  private readonly pickTarget = new THREE.WebGLRenderTarget(PICK_SIDE, PICK_SIDE);
  private readonly pickMaterials = {
    spine: spinePickMaterial(this.shared),
    section: sectionPickMaterial(),
    soma: somaPickMaterial(),
  };
  private readonly spinePicks: THREE.Mesh[] = [];

  private colourBy: TColourBy = ColourBy.Type;
  private palette = DEFAULT_PALETTES.light;
  private selection: TSelection = { arbor: null, section: null, spine: null };
  private visibility: TVisibility = {
    hiddenTypes: [],
    hiddenArbors: [],
    hiddenSpineTypes: [],
    onlySelected: false,
  };
  private hoveredRow: number | null = null;
  private hoverLine: LineSegments2 | null = null;
  private hoveredSpine: number | null = null;
  private mode: TMorphologyMode = MorphologyMode.Tube;
  private spinesShown = true;
  private sectionLine = false;

  private detailOn = true;
  private fetchFull: ((spines: number[]) => Promise<TFullSpine[]>) | null = null;
  private readonly detailMeshes = new Map<number, THREE.Mesh>();
  private readonly detailCache = new Map<number, TSurface>();
  private readonly detailPending = new Set<number>();
  /** Spines whose full mesh could not be fetched, and when each may be asked for again. */
  private readonly detailRetryAt = new Map<number, number>();
  /** The pack the full meshes come from is gone: no more are asked for, those fetched stay. */
  private detailGone = false;
  private detailCached = 0;
  private detailTimer: ReturnType<typeof setTimeout> | null = null;
  private detailLast = 0;

  /** The camera is on the focused spine, and turns about its axis where asked to; a pan or a far zoom out leaves it. */
  private landed = false;
  /** The setting's choice; a gesture pauses the turn until the next spine. */
  private spinChoice = false;
  private spinPaused = false;
  /** The spine-view cut, `share` 0 to 1 of the way in towards `on`, about a spine of `radius` landed on at `frame` half height. */
  private cut = { radius: 0, frame: 1, share: 0, on: false };
  private lastWork = performance.now();
  private down: { x: number; y: number; id: number; multi: boolean } | null = null;
  private hoverQueued = false;
  private pointer = { x: 0, y: 0 };
  private clickListeners = new Set<(hit: THit | null) => void>();
  private contextListeners = new Set<(lost: boolean) => void>();
  private readonly rebuildListeners = new Set<() => void>();

  constructor(container: HTMLElement) {
    super(container, { surface: [], composeAlways: true, powerPreference: 'high-performance' });
    this.surfaces.add(this.inner);
    this.scene.add(this.lines, this.shell);
    this.spineMaterial = innerMaterial(this.shared, InnerKind.Spine, '#ffffff', true);
    this.detailMaterial = innerMaterial(this.shared, InnerKind.Spine, '#ffffff');
    this.layer = new EmMeshLayer({
      parents: [this.shell],
      overlay: this.shell,
      chunkMeshes: (geometry) => {
        const depth = new THREE.Mesh(geometry, this.shellMaterials.depth);
        const front = new THREE.Mesh(geometry, this.shellMaterials.front);
        depth.renderOrder = 1;
        front.renderOrder = 2;
        return [[depth, front]];
      },
      drawUnseen: (objects) => this.drawUnseen(objects),
      invalidate: () => this.invalidate(),
    });
    this.controls.addEventListener('start', this.onGesture);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    this.canvas.addEventListener('pointermove', this.onPointerMove);
    this.canvas.addEventListener('pointerleave', this.onPointerLeave);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerCancel);
  }

  protected override disposeContent(): void {
    this.controls.removeEventListener('start', this.onGesture);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerleave', this.onPointerLeave);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerCancel);
    if (this.detailTimer !== null) clearTimeout(this.detailTimer);
    this.layer.clear();
    this.gtao?.dispose();
    this.pickTarget.dispose();
    for (const root of [this.inner, this.lines, this.pickScene]) {
      root.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    }
    for (const m of [
      this.spineMaterial,
      this.detailMaterial,
      this.shellMaterials.depth,
      this.shellMaterials.front,
      ...Object.values(this.pickMaterials),
    ]) {
      m.dispose();
    }
    for (const t of Object.values(this.state ?? {})) t.dispose();
    this.clickListeners.clear();
    this.contextListeners.clear();
    this.rebuildListeners.clear();
  }

  // ---------------------------------------------------------------------------
  // Content

  /** The morphology part: its centre lines, the section and spine textures, and the view framed on it. */
  setMorphology(morphology: TSpinyMorphology, origin: TVec3): void {
    this.morphology = morphology;
    this.origin = origin;
    const { analysis, points, index } = morphology;
    const n = points.length / 4;
    this.at = new Float32Array(n * 3);
    for (let i = 0; i < n; i++)
      for (let k = 0; k < 3; k++) this.at[i * 3 + k] = points[i * 4 + k] - origin[k];

    for (const t of Object.values(this.state ?? {})) t.dispose();
    this.state = {
      sections: stateTexture(analysis.rows.first.length, 4),
      spines: stateTexture(index.spines, 4),
      swapped: stateTexture(index.spines, 1),
    };
    this.shared.tSectionState.value = this.state.sections;
    this.shared.tSpineState.value = this.state.spines;
    this.shared.tSwapped.value = this.state.swapped;
    this.spines = this.spineData(morphology, origin);

    for (const line of this.arborLines) this.lines.remove(line);
    this.arborLines = analysis.arbors.map((arbor) => {
      const geometry = new LineSegmentsGeometry();
      geometry.setPositions(this.segmentsOf(arbor.rows));
      const line = new LineSegments2(geometry, new LineMaterial({ linewidth: 1.4 }));
      line.frustumCulled = false;
      this.lines.add(line);
      return line;
    });

    const box = new THREE.Box3();
    const sample: number[] = [];
    for (let i = 0; i < n; i++) {
      box.expandByPoint(new THREE.Vector3(this.at[i * 3], this.at[i * 3 + 1], this.at[i * 3 + 2]));
      if (i % 100 === 0) sample.push(this.at[i * 3], this.at[i * 3 + 1], this.at[i * 3 + 2]);
    }
    this.bounds.copy(box);
    this.fitPoints = new Float32Array(sample);
    this.fitAO();
    this.placeShell();
    this.repaint(true);
    this.resetView();
  }

  private spineData({ index, table }: TSpinyMorphology, origin: TVec3): TSpineData {
    const n = index.spines;
    const column = (field: string) => tableColumn(index, table, field);
    const [type, cx, cy, cz, radius, ax, ay, az, x, y, z, px, py, pz, full] = [
      'type',
      'cx',
      'cy',
      'cz',
      'radius',
      'ax',
      'ay',
      'az',
      'x',
      'y',
      'z',
      'centerX',
      'centerY',
      'centerZ',
      'fullTriangles',
    ].map(column);
    const out: TSpineData = {
      types: new Uint8Array(n),
      centres: new Float32Array(n * 3),
      radii: new Float32Array(n),
      axes: new Float32Array(n * 3),
      positions: new Float32Array(n * 3),
      centrePositions: new Float32Array(n * 3),
      fullTriangles: new Float32Array(n),
    };
    for (let s = 0; s < n; s++) {
      out.types[s] = type(s);
      out.centres.set([cx(s) - origin[0], cy(s) - origin[1], cz(s) - origin[2]], s * 3);
      out.radii[s] = radius(s);
      out.axes.set([ax(s), ay(s), az(s)], s * 3);
      out.positions.set([x(s) - origin[0], y(s) - origin[1], z(s) - origin[2]], s * 3);
      out.centrePositions.set([px(s) - origin[0], py(s) - origin[1], pz(s) - origin[2]], s * 3);
      out.fullTriangles[s] = full(s);
    }
    return out;
  }

  /** The segments of the rows, with the one that joins each to its parent, as pairs of points. */
  private segmentsOf(rows: number[]): number[] {
    const a = this.morphology?.analysis;
    if (!a) return [];
    const { first, end, parent, type } = a.rows;
    const p = this.at;
    const out: number[] = [];
    for (const r of rows) {
      const up = parent[r];
      if (up >= 0 && type[up] !== SWC_SOMA && end[r] > first[r]) {
        const j = end[up] - 1;
        out.push(
          p[j * 3],
          p[j * 3 + 1],
          p[j * 3 + 2],
          p[first[r] * 3],
          p[first[r] * 3 + 1],
          p[first[r] * 3 + 2]
        );
      }
      for (let i = first[r] + 1; i < end[r]; i++) {
        out.push(p[i * 3 - 3], p[i * 3 - 2], p[i * 3 - 1], p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
      }
    }
    return out;
  }

  /** The view part: the soma, and the spines in their chunks. */
  setView(view: TSpinyView): void {
    const soma = surfaceGeometry(view.soma, true);
    this.soma = placedMesh(soma, innerMaterial(this.shared, InnerKind.Plain, this.palette.soma));
    this.somaPick = placedMesh(soma, this.pickMaterials.soma);
    this.inner.add(this.soma);
    this.pickScene.add(this.somaPick);
    this.setSomaShown(this.somaShown);
    this.spineOff = new Uint8Array(this.spines?.radii.length ?? 0);
    for (const chunk of view.chunks) {
      const g = surfaceGeometry({ ...chunk, indices: chunk.indices.slice() }, true);
      g.index?.setUsage(THREE.DynamicDrawUsage);
      this.chunkIndices.push({ all: chunk.indices, starts: chunk.starts, first: chunk.first });
      const ids = new THREE.BufferAttribute(chunk.spineIds, 1);
      ids.onUpload(releaseArray);
      g.setAttribute('spineId', ids);
      const [x, y, z, r] = chunk.sphere;
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, y, z), r);
      const mesh = new THREE.Mesh(g, this.spineMaterial);
      this.spineMeshes.push(mesh);
      this.inner.add(mesh);
      const pick = new THREE.Mesh(g, this.pickMaterials.spine);
      this.spinePicks.push(pick);
      this.pickScene.add(pick);
    }
    this.fitSpineIndex();
    this.updateDetail();
  }

  /** The tube mesh, with the section of each of its vertices; the mesher's own soma is dropped. */
  setTube(result: MeshResult, rows: Int32Array): void {
    const types = result.vertexTypes;
    const all = result.indices;
    const kept = new Uint32Array(all.length);
    let k = 0;
    for (let t = 0; t < all.length; t += 3) {
      const [a, b, c] = [all[t], all[t + 1], all[t + 2]];
      if (types[a] === SWC_SOMA && types[b] === SWC_SOMA && types[c] === SWC_SOMA) continue;
      kept[k++] = a;
      kept[k++] = b;
      kept[k++] = c;
    }
    this.tubeIndex = kept.slice(0, k);
    this.tubeRows = rows;
    const n = result.positions.length / 3;
    const g = surfaceGeometry(
      {
        positions: result.positions,
        normals: packNormals(result.normals),
        indices: this.tubeIndex.slice(),
      },
      true
    );
    g.index?.setUsage(THREE.DynamicDrawUsage);
    const sectionRow = new Float32Array(n);
    sectionRow.set(rows);
    g.setAttribute('sectionRow', new THREE.BufferAttribute(sectionRow, 1).onUpload(releaseArray));
    this.tube = placedMesh(g, innerMaterial(this.shared, InnerKind.Section, '#ffffff'));
    this.tube.position.fromArray(result.center);
    this.inner.add(this.tube);
    this.tubePick = placedMesh(g, this.pickMaterials.section);
    this.tubePick.position.fromArray(result.center);
    this.pickScene.add(this.tubePick);
    this.tubeHiddenKey = '';
    this.repaint(false);
  }

  /** Where the full spines are fetched from, as the view zooms in on them. */
  setFullSource(fetch: (spines: number[]) => Promise<TFullSpine[]>): void {
    this.fetchFull = fetch;
    this.detailGone = false;
    this.updateDetail();
  }

  // ---------------------------------------------------------------------------
  // The EM mesh

  /** The EM mesh's chunks are in µm around its centre, in the file's frame: moved there in the view's. */
  private placeShell(): void {
    const c = this.shellCentre;
    this.shell.visible = c !== null && this.shellShown;
    if (c)
      this.shell.position.set(c[0] - this.origin[0], c[1] - this.origin[1], c[2] - this.origin[2]);
    this.clipBounds =
      c && this.shellBox
        ? this.shellBox.clone().translate(this.shell.position).union(this.bounds)
        : null;
    this.invalidate();
  }

  private shellShown = true;

  setStandIn(standIn: StandIn): void {
    this.shellBox = this.layer.setStandIn(standIn).expandByScalar(standIn.errorUm);
    this.shellCentre = standIn.centre ?? null;
    this.placeShell();
  }

  setFull(mesh: PackedMesh, on: IFullCallbacks = {}): void {
    if (mesh.centre) this.shellCentre = mesh.centre;
    this.layer.setFull(mesh, on);
    this.placeShell();
  }

  clear(): void {
    this.layer.clear();
    this.shellCentre = null;
    this.shellBox = null;
    this.placeShell();
  }

  /** The GPU took the context, with all that was drawn (true), or gave it back (false). */
  onContextChange(listener: (lost: boolean) => void): () => void {
    this.contextListeners.add(listener);
    return () => this.contextListeners.delete(listener);
  }

  /** The context was given back without the full EM mesh, which was up or on its way. */
  onRebuildNeeded(listener: () => void): () => void {
    this.rebuildListeners.add(listener);
    return () => this.rebuildListeners.delete(listener);
  }

  protected override contextLost(): void {
    this.layer.contextLost();
    for (const listener of this.contextListeners) listener(true);
  }

  protected override contextRestored(): void {
    for (const listener of this.contextListeners) listener(false);
    if (!this.layer.contextRestored()) return;
    for (const listener of this.rebuildListeners) listener();
  }

  setShell(look: { shown: boolean; opacity: number; color: string }): void {
    this.shellShown = look.shown;
    this.shellUniforms.uOpacity.value = look.opacity;
    this.shellUniforms.uColor.value.set(look.color);
    this.placeShell();
  }

  // ---------------------------------------------------------------------------
  // What is shown

  setPalette(palette: TPalette): void {
    const before = this.palette;
    this.palette = palette;
    if (this.soma) (this.soma.material as THREE.MeshStandardMaterial).color.set(palette.soma);
    const { neurites, arbors, spineTypes } = palette;
    if (
      neurites !== before.neurites ||
      arbors !== before.arbors ||
      spineTypes !== before.spineTypes
    )
      this.repaint(true);
    this.invalidate();
  }

  setColourBy(colourBy: TColourBy): void {
    if (colourBy === this.colourBy) return;
    this.colourBy = colourBy;
    this.repaint(true);
  }

  setSelection(selection: TSelection): void {
    const spineChanged = selection.spine !== this.selection.spine;
    this.selection = selection;
    if (spineChanged) this.landed = false;
    if (selection.spine === null) this.releaseCut();
    this.repaint(false);
    this.showOverlay();
  }

  setVisibility(visibility: TVisibility): void {
    this.visibility = visibility;
    this.repaint(false);
    this.showOverlay();
  }

  setMorphologyMode(mode: TMorphologyMode): void {
    this.mode = mode;
    this.showMorphology();
    this.showOverlay();
    this.showHoverLine();
  }

  setSomaShown(on: boolean): void {
    this.somaShown = on;
    for (const m of [this.soma, this.somaPick]) if (m) m.visible = on;
    this.invalidate();
  }

  setSpinesShown(on: boolean): void {
    this.spinesShown = on;
    this.repaint(false);
    this.updateDetail();
  }

  setWireframe(on: boolean): void {
    this.spineMaterial.wireframe = on;
    this.detailMaterial.wireframe = on;
    this.invalidate();
  }

  setFullDetail(on: boolean): void {
    this.detailOn = on;
    this.updateDetail();
  }

  setSectionLine(on: boolean): void {
    this.sectionLine = on;
    this.showOverlay();
  }

  setOcclusion(on: boolean): void {
    this.shared.uAOAmount.value = on ? AO_AMOUNT : 0;
    if (on) this.ensureAO();
    this.invalidate();
  }

  /** Paint the textures and the lines from the selection, the key and the pointer. */
  private repaint(colours: boolean): void {
    const m = this.morphology;
    const spines = this.spines;
    if (!m || !spines) return;
    const { analysis, index } = m;
    this.arborState = arborStates(analysis.arbors, this.selection.arbor, this.visibility);
    const state = this.state;
    if (!state) return;
    paintSections(
      analysis,
      this.colourBy,
      this.palette,
      this.arborState,
      this.selection,
      this.hoveredRow,
      state.sections.image.data
    );
    state.sections.needsUpdate = true;
    if (colours)
      this.spineBase = spineColours(
        analysis,
        index.typeNames,
        spines.types,
        this.colourBy,
        this.palette
      );
    const hiddenTypes = new Set(this.visibility.hiddenSpineTypes);
    paintSpines(
      this.spineBase,
      analysis.spineArbor,
      this.arborState,
      (s) => this.spinesShown && !hiddenTypes.has(spines.types[s]),
      this.selection.spine,
      this.hoveredSpine,
      state.spines.image.data
    );
    state.spines.needsUpdate = true;
    this.paintLines();
    this.fitTubeIndex();
    this.fitSpineIndex();
    this.showMorphology();
  }

  private paintLines(): void {
    const a = this.morphology?.analysis;
    if (!a) return;
    const hoveredArbor = this.hoveredRow === null ? null : a.rows.arbor[this.hoveredRow];
    this.arborLines.forEach((line, i) => {
      const material = line.material as LineMaterial;
      const [r, g, b] = arborRgb(a.arbors[i], this.colourBy, this.palette, this.arborState);
      material.color.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
      const hovered = i === hoveredArbor && this.arborState[i] === ArborState.Shown;
      if (hovered) material.color.lerp(new THREE.Color('#ffffff'), 0.35);
      material.linewidth = hovered ? 2.2 : 1.4;
    });
    this.showHoverLine();
  }

  /** With lines, the section under the pointer, thicker than its arbor's. */
  private showHoverLine(): void {
    const a = this.morphology?.analysis;
    const linesDrawn =
      this.mode === MorphologyMode.Line || (this.mode === MorphologyMode.Tube && !this.tube);
    const hovered = linesDrawn ? this.hoveredRow : null;
    this.dropLine(this.hoverLine);
    this.hoverLine = null;
    if (!a || hovered === null || hovered === markedSection(this.selection)) return;
    const arbor = a.rows.arbor[hovered];
    if (this.arborState[arbor] === ArborState.Hidden) return;
    const color = arborColour(a.arbors[arbor], this.colourBy, this.palette);
    this.hoverLine = this.sectionSegments(hovered, { color, linewidth: 3.5 });
    this.hoverLine.renderOrder = 9;
  }

  private dropLine(object: LineSegments2 | THREE.Points | null): void {
    if (!object) return;
    this.lines.remove(object);
    object.geometry.dispose();
    (object.material as THREE.Material).dispose();
  }

  private sectionSegments(row: number, look: LineMaterialParameters): LineSegments2 {
    const geometry = new LineSegmentsGeometry();
    geometry.setPositions(this.segmentsOf([row]));
    const material = new LineMaterial(look);
    material.resolution.set(this.width, this.height);
    const line = new LineSegments2(geometry, material);
    line.frustumCulled = false;
    this.lines.add(line);
    return line;
  }

  /** Hidden arbors leave the tube's triangle list, so they are neither drawn, picked, nor a source of occlusion. */
  private fitTubeIndex(): void {
    const a = this.morphology?.analysis;
    const mesh = this.tube;
    if (!a || !mesh) return;
    const key = Array.from(this.arborState, (s) => (s === ArborState.Hidden ? 1 : 0)).join('');
    if (key === this.tubeHiddenKey) return;
    this.tubeHiddenKey = key;
    const all = this.tubeIndex;
    const out = mesh.geometry.index?.array;
    if (!out) return;
    const hidden = (v: number) => {
      const row = this.tubeRows[v];
      const arbor = row >= 0 ? a.rows.arbor[row] : -1;
      return arbor >= 0 && this.arborState[arbor] === ArborState.Hidden;
    };
    let n = 0;
    for (let t = 0; t < all.length; t += 3) {
      if (hidden(all[t]) || hidden(all[t + 1]) || hidden(all[t + 2])) continue;
      out[n++] = all[t];
      out[n++] = all[t + 1];
      out[n++] = all[t + 2];
    }
    drawIndex(mesh.geometry, n);
  }

  /** Hidden spines leave their chunk's triangle list, so they are neither drawn, picked, nor a source of occlusion. */
  private fitSpineIndex(): void {
    const st = this.state?.spines.image.data;
    if (!st) return;
    const off = this.spineOff;
    this.spineMeshes.forEach((mesh, c) => {
      const { all, starts, first } = this.chunkIndices[c];
      let changed = false;
      for (let k = 0; k < starts.length - 1; k++) {
        const hidden = st[(first + k) * 4 + 3] === Alpha.Hidden ? 1 : 0;
        if (off[first + k] !== hidden) changed = true;
        off[first + k] = hidden;
      }
      const out = mesh.geometry.index?.array;
      if (!changed || !out) return;
      let n = 0;
      for (let k = 0; k < starts.length - 1; k++) {
        if (off[first + k]) continue;
        out.set(all.subarray(starts[k], starts[k + 1]), n);
        n += starts[k + 1] - starts[k];
      }
      drawIndex(mesh.geometry, n);
    });
    for (const [s, mesh] of this.detailMeshes) mesh.visible = !off[s];
  }

  private showMorphology(): void {
    const mode = this.mode;
    this.arborLines.forEach((line, i) => {
      line.visible = mode !== MorphologyMode.Off && this.arborState[i] !== ArborState.Hidden;
    });
    if (this.tube) this.tube.visible = mode === MorphologyMode.Tube;
    if (this.tubePick) this.tubePick.visible = mode === MorphologyMode.Tube;
    this.invalidate();
  }

  /** The selected section's centre line in the highlight; with "Section centre line", through everything, with a dot per point. */
  private showOverlay(): void {
    this.dropLine(this.overlay.line);
    this.dropLine(this.overlay.dots);
    this.overlay = { line: null, dots: null };
    const a = this.morphology?.analysis;
    const row = markedSection(this.selection);
    const hidden = row !== null && this.arborState[a?.rows.arbor[row] ?? -1] === ArborState.Hidden;
    if (!a || row === null || hidden || this.mode === MorphologyMode.Off) {
      this.invalidate();
      return;
    }
    const through = this.sectionLine;
    const line = this.sectionSegments(row, {
      color: SECTION_HIGHLIGHT,
      linewidth: 3,
      depthTest: !through,
      transparent: through,
    });
    line.renderOrder = 10;
    this.overlay = { line, dots: null };
    if (through) {
      const points = new THREE.BufferGeometry();
      points.setAttribute(
        'position',
        new THREE.BufferAttribute(this.at.slice(a.rows.first[row] * 3, a.rows.end[row] * 3), 3)
      );
      const dots = new THREE.Points(points, pointMaterial(this.pointDotSize, POINT_DOT.color));
      const count = a.rows.end[row] - a.rows.first[row];
      this.pointGap = a.rows.length[row] / Math.max(1, count - 1);
      dots.frustumCulled = false;
      dots.renderOrder = 11;
      this.lines.add(dots);
      this.overlay.dots = dots;
    }
    this.invalidate();
  }

  /** A dot at each spine's centre or surface position, as the file gives it. */
  setDots(which: TDotKind, on: boolean): void {
    const spines = this.spines;
    if (!spines) return;
    if (on && !this.dots[which]) {
      const n = spines.radii.length;
      const geometry = new THREE.BufferGeometry();
      const at = which === DotKind.Centre ? spines.centrePositions : spines.positions;
      geometry.setAttribute('position', new THREE.BufferAttribute(at, 3));
      geometry.setAttribute(
        'spineId',
        new THREE.BufferAttribute(
          Float32Array.from({ length: n }, (_, s) => s),
          1
        )
      );
      const dots = new THREE.Points(
        geometry,
        dotMaterial(
          this.shared,
          this.dotSize,
          which === DotKind.Centre ? 1 : 0.6,
          DOT_COLORS[which]
        )
      );
      dots.frustumCulled = false;
      dots.renderOrder = which === DotKind.Centre ? 8 : 9;
      this.lines.add(dots);
      this.dots[which] = dots;
    }
    const dots = this.dots[which];
    if (dots) dots.visible = on;
    this.invalidate();
  }

  // ---------------------------------------------------------------------------
  // Frames

  /** µm a CSS pixel covers. */
  private umPerPixel(): number {
    return this.currentPixelScale ?? 1;
  }

  protected override work(moving: boolean): boolean {
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.lastWork) / 1000);
    this.lastWork = now;
    this.stepCut(dt);
    const uploading = this.layer.uploadSome(moving ? 4 : 12);
    const spine = this.landed && this.spinChoice && !this.spinPaused ? this.selection.spine : null;
    if (spine === null || this.down !== null || !this.spines) return uploading;
    const a = this.spines.axes;
    const turn = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(a[spine * 3], a[spine * 3 + 1], a[spine * 3 + 2]).normalize(),
      SPIN_RAD_PER_S * dt
    );
    const camera = this.camera;
    const target = this.controls.target;
    camera.position.sub(target).applyQuaternion(turn).add(target);
    camera.quaternion.premultiply(turn);
    followScreenUp(this.controls);
    this.invalidate();
    return true;
  }

  private stepCut(dt: number): void {
    const { on, share } = this.cut;
    if (share === (on ? 1 : 0)) return;
    const step = (dt * 1000) / SPINE_CUT_MS[on ? 'in' : 'out'];
    this.cut.share = THREE.MathUtils.clamp(share + (on ? step : -step), 0, 1);
    this.invalidate();
  }

  protected override cutRange(
    distance: number,
    reach: number,
    range: { near: number; far: number }
  ): { near: number; far: number } {
    const { radius, frame, share } = this.cut;
    if (share === 0) return range;
    const keep = spineCutKeep(radius, frame, halfHeightAt(reach, FOV));
    const t = THREE.MathUtils.smoothstep(share, 0, 1);
    const toward = (whole: number, kept: number) =>
      whole <= kept ? whole : whole * (kept / whole) ** t;
    return {
      near: distance - toward(distance - range.near, keep),
      far: distance + toward(range.far - distance, keep),
    };
  }

  protected override cameraTied(distance: number, reach: number): void {
    super.cameraTied(distance, reach);
    const spine = this.selection.spine;
    if (!this.landed || spine === null || !this.spines) return;
    const c = this.spines.centres;
    const t = this.controls.target;
    const shift = Math.hypot(t.x - c[spine * 3], t.y - c[spine * 3 + 1], t.z - c[spine * 3 + 2]);
    const { radius, frame } = this.cut;
    if (leavesSpineFocus(shift, radius, halfHeightAt(reach, FOV), frame)) this.leaveFocus();
  }

  /** The cut stays on through a flight to a spine, and goes once the camera leaves or the flight is cut short. */
  private leaveFocus(): void {
    this.landed = false;
    this.releaseCut();
  }

  private releaseCut(): void {
    if (!this.cut.on) return;
    this.cut.on = false;
    this.lastWork = performance.now();
    this.invalidate();
  }

  protected override beforeDraw(moving: boolean): void {
    this.layer.choose({
      cssPixel: this.cssPixelNear(this.bounds),
      pixelRatio: this.renderer.getPixelRatio(),
      forced: 'auto',
      moving,
      slow: false,
    });
    const ratio = this.renderer.getPixelRatio();
    this.dotSize.value =
      THREE.MathUtils.clamp((2 * DOT_RADIUS_UM) / this.umPerPixel(), 5, 18) * ratio;
    if (this.overlay.dots) {
      const gap = this.pointGap / this.umPerPixel();
      this.overlay.dots.visible = gap >= POINT_DOT.minGap;
      this.pointDotSize.value = Math.min(gap * POINT_DOT.share, POINT_DOT.max) * ratio;
    }
    if (!this.gtao || this.shared.uAOAmount.value === 0) {
      this.shared.tForwardAO.value = null;
      return;
    }
    const previous = this.renderer.getRenderTarget();
    this.gtao.render(this.renderer, null as never, null as never, 0, false);
    this.renderer.setRenderTarget(previous);
    this.shared.tForwardAO.value = this.gtao.gtaoMap;
  }

  protected override afterDraw(): void {
    this.scheduleDetail();
  }

  protected override frameChanged(): void {
    this.fitAO();
  }

  private ensureAO(): void {
    if (this.gtao) return;
    const gtao = new GTAOPass(this.surfaces, this.camera, 2, 2);
    gtao.output = GTAOPass.OUTPUT.Off;
    gtao.gtaoMaterial.defines.PERSPECTIVE_CAMERA = 0;
    configureGtao(gtao);
    this.gtao = gtao;
    this.fitAO();
  }

  private fitAO(): void {
    const ratio = this.renderer.getPixelRatio();
    this.shared.uBufferSize.value.set(this.width * ratio, this.height * ratio);
    this.lines.traverse((o) =>
      ((o as THREE.Mesh).material as LineMaterial | undefined)?.resolution?.set(
        this.width,
        this.height
      )
    );
    if (!this.gtao) return;
    this.gtao.camera = this.camera;
    this.gtao.setSize(
      Math.max(1, Math.round(this.width * ratio * AO_SCALE)),
      Math.max(1, Math.round(this.height * ratio * AO_SCALE))
    );
    const radius = aoRadius(ratio);
    this.gtao.updateGtaoMaterial({ radius, thickness: radius });
  }

  // ---------------------------------------------------------------------------
  // Picking

  /** What is under the CSS pixel: a spine large enough to aim at, else a section; with lines, the nearest within a few pixels. */
  pick(x: number, y: number): THit | null {
    const a = this.morphology?.analysis;
    const spines = this.spines;
    const hit = decodePick(this.pickValue(x, y));
    let small: THit | null = null;
    if (hit?.kind === HitKind.Spine && a && spines) {
      const px = (2 * spines.radii[hit.spine]) / this.umPerPixel();
      const row = a.spineRow[hit.spine];
      if (px >= SPINE_PICK_PX || row < 0 || hit.spine === this.selection.spine) return hit;
      small = { kind: HitKind.Section, row };
    } else if (hit) return hit;
    if (this.mode === MorphologyMode.Off) return small;
    const row = this.pickLine(x, y);
    return row === null ? small : { kind: HitKind.Section, row };
  }

  /** The value the pick scene draws nearest the CSS pixel. */
  private pickValue(x: number, y: number): number | null {
    const r = this.renderer;
    const ratio = r.getPixelRatio();
    const side = PICK_SIDE;
    const middle = (side - 1) / 2;
    const at = {
      width: Math.floor(this.width * ratio),
      height: Math.floor(this.height * ratio),
      left: Math.floor(x * ratio) - middle,
      top: Math.floor(y * ratio) - middle,
    };
    const camera = this.camera;
    camera.setViewOffset(at.width, at.height, at.left, at.top, side, side);
    camera.updateMatrixWorld();
    const previous = r.getRenderTarget();
    const clear = r.getClearColor(new THREE.Color());
    const alpha = r.getClearAlpha();
    const tone = r.toneMapping;
    const pixels = new Uint8Array(side * side * 4);
    try {
      r.toneMapping = THREE.NoToneMapping;
      r.setRenderTarget(this.pickTarget);
      r.setClearColor(0x000000, 0);
      r.clear();
      r.render(this.pickScene, camera);
      r.readRenderTargetPixels(this.pickTarget, 0, 0, side, side, pixels);
    } finally {
      r.setRenderTarget(previous);
      r.setClearColor(clear, alpha);
      r.toneMapping = tone;
      camera.clearViewOffset();
    }
    const rows = new Uint8Array(pixels.length);
    for (let j = 0; j < side; j++)
      rows.set(pixels.subarray((side - 1 - j) * side * 4, (side - j) * side * 4), j * side * 4);
    return cellNearMiddle(inView(rows, side, at), side);
  }

  /** The section whose centre line passes nearest the CSS pixel, within a few pixels; of those right under it, the nearest the camera. */
  private pickLine(x: number, y: number): number | null {
    const a = this.morphology?.analysis;
    if (!a) return null;
    const camera = this.camera;
    camera.updateMatrixWorld();
    const m = new THREE.Matrix4().multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse
    ).elements;
    const p = this.at;
    const w = this.width / 2;
    const h = this.height / 2;
    const sx = (i: number) =>
      (m[0] * p[i * 3] + m[4] * p[i * 3 + 1] + m[8] * p[i * 3 + 2] + m[12] + 1) * w;
    const sy = (i: number) =>
      (1 - (m[1] * p[i * 3] + m[5] * p[i * 3 + 1] + m[9] * p[i * 3 + 2] + m[13])) * h;
    const sz = (i: number) => m[2] * p[i * 3] + m[6] * p[i * 3 + 1] + m[10] * p[i * 3 + 2] + m[14];
    const { first, end, parent, type, arbor } = a.rows;
    let best = Infinity;
    let bestDepth = Infinity;
    let bestRow: number | null = null;
    for (let r = 0; r < first.length; r++) {
      if (arbor[r] < 0 || this.arborState[arbor[r]] === ArborState.Hidden || end[r] <= first[r])
        continue;
      const up = parent[r];
      const start = up >= 0 && type[up] !== SWC_SOMA ? end[up] - 1 : first[r];
      let ax = sx(start);
      let ay = sy(start);
      let ai = start;
      for (let i = first[r]; i < end[r]; i++) {
        const bx = sx(i);
        const by = sy(i);
        const dx = bx - ax;
        const dy = by - ay;
        const l2 = dx * dx + dy * dy;
        const t = l2 > 0 ? Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0;
        const d = (x - ax - dx * t) ** 2 + (y - ay - dy * t) ** 2;
        const z = d < LINE_PICK_PX ** 2 ? sz(ai) + (sz(i) - sz(ai)) * t : Infinity;
        if (Math.abs(z) <= 1 && (best < 1 && d < 1 ? z < bestDepth : d < best)) {
          best = d;
          bestDepth = z;
          bestRow = r;
        }
        ax = bx;
        ay = by;
        ai = i;
      }
    }
    return bestRow;
  }

  /** A click on the view, with what is under it: a press let go within a few pixels. */
  onClick(listener: (hit: THit | null) => void): () => void {
    this.clickListeners.add(listener);
    return () => this.clickListeners.delete(listener);
  }

  private localPoint(e: PointerEvent): { x: number; y: number } {
    const box = this.canvas.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  }

  private onPointerDown = (e: PointerEvent): void => {
    if (this.down) this.down.multi = true;
    else this.down = { x: e.clientX, y: e.clientY, id: e.pointerId, multi: false };
  };

  private onPointerUp = (e: PointerEvent): void => {
    const down = this.down;
    if (!down || e.pointerId !== down.id) return;
    this.down = null;
    this.invalidate();
    if (down.multi || !clicks(down, { x: e.clientX, y: e.clientY })) {
      this.stopSpineSpin();
      return;
    }
    if (e.button !== 0) return;
    if (e.target !== this.canvas) return;
    const { x, y } = this.localPoint(e);
    const hit = this.pick(x, y);
    for (const listener of this.clickListeners) listener(hit);
  };

  override viewAlong(axis: Axis, sign: Sign): void {
    this.stopSpineSpin();
    if (!this.landed) this.releaseCut();
    super.viewAlong(axis, sign);
  }

  override resetView(): void {
    this.stopSpineSpin();
    this.leaveFocus();
    super.resetView();
  }

  private onGesture = (): void => {
    if (this.landed) return;
    this.stopSpineSpin();
    this.releaseCut();
  };

  private stopSpineSpin(): void {
    this.spinPaused = true;
  }

  private onPointerCancel = (): void => {
    this.down = null;
    this.invalidate();
  };

  private onPointerMove = (e: PointerEvent): void => {
    this.pointer = this.localPoint(e);
    if (e.buttons !== 0 || this.hoverQueued || !this.morphology) return;
    this.hoverQueued = true;
    requestAnimationFrame(() => {
      this.hoverQueued = false;
      if (this.disposed) return;
      const hit = this.pick(this.pointer.x, this.pointer.y);
      const rowArbor = this.morphology?.analysis.rows.arbor;
      this.hover(
        hit?.kind === HitKind.Spine ? hit.spine : null,
        hit?.kind === HitKind.Section && rowArbor && rowArbor[hit.row] >= 0 ? hit.row : null
      );
      this.canvas.style.cursor = hit === null ? '' : 'pointer';
    });
  };

  private onPointerLeave = (): void => this.hover(null, null);

  /** Only the texels the pointer leaves and comes to are painted again. */
  private hover(spine: number | null, row: number | null): void {
    if (spine === this.hoveredSpine && row === this.hoveredRow) return;
    const state = this.state;
    const a = this.morphology?.analysis;
    if (state && a && row !== this.hoveredRow) {
      moveSectionGlow(state.sections.image.data, a, this.hoveredRow, row);
      state.sections.needsUpdate = true;
    }
    if (state && spine !== this.hoveredSpine) {
      moveSpineGlow(state.spines.image.data, this.hoveredSpine, spine);
      state.spines.needsUpdate = true;
    }
    this.hoveredSpine = spine;
    this.hoveredRow = row;
    this.paintLines();
    this.invalidate();
  }

  // ---------------------------------------------------------------------------
  // Flights

  /** Fly so that the rows fill the view, without turning the camera. */
  private flyToRows(rows: number[], frame: { margin: number; least: number }): void {
    const a = this.morphology?.analysis;
    if (!a || rows.length === 0) return;
    const q = this.camera.quaternion;
    const axis = (x: number, y: number, z: number) =>
      new THREE.Vector3(x, y, z).applyQuaternion(q).toArray() as TVec3;
    const framed = frameRows(
      this.at,
      rows.map((r) => [a.rows.first[r], a.rows.end[r]]),
      [axis(1, 0, 0), axis(0, 1, 0), axis(0, 0, 1)],
      this.width / Math.max(this.height, 1),
      frame.margin,
      frame.least
    );
    if (!framed) return;
    this.flyTo({
      target: new THREE.Vector3(...framed.target),
      distance: distanceFor(framed.halfHeight, FOV),
    });
  }

  /** Frame the selection: the spine in focus, its section, its arbor, or the whole neuron. */
  frameSelection(selection: TSelection): void {
    const a = this.morphology?.analysis;
    if (!a) return;
    match(selection)
      .with({ spine: P.number }, ({ spine }) => this.focusSpine(spine))
      .with({ section: P.number }, ({ section }) => this.flyToRows([section], FRAMES.section))
      .with({ arbor: P.when((i) => i !== null && a.arbors[i] !== undefined) }, ({ arbor }) =>
        this.flyToRows(a.arbors[arbor as number].rows, FRAMES.arbor)
      )
      .otherwise(() =>
        this.flyToRows(
          a.arbors.flatMap((arbor) => arbor.rows),
          FRAMES.all
        )
      );
  }

  /** Fly to the spine, its tip up on the screen, seen from the side the camera is on; then turn about its axis where set to. */
  private focusSpine(spine: number, keepDistance = false): void {
    const spines = this.spines;
    if (!spines) return;
    this.spinPaused = false;
    const centre = new THREE.Vector3().fromArray(spines.centres, spine * 3);
    const axis = new THREE.Vector3().fromArray(spines.axes, spine * 3).normalize();
    const side = new THREE.Vector3()
      .subVectors(this.camera.position, this.controls.target)
      .normalize();
    side.addScaledVector(axis, -side.dot(axis));
    if (side.lengthSq() < 1e-6) {
      const across =
        Math.abs(axis.x) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
      side.crossVectors(axis, across);
    }
    side.normalize();
    const orientation = orientationFrom(side, axis);
    const there =
      keepDistance &&
      this.camera.quaternion.angleTo(orientation) < 1e-3 &&
      this.controls.target.distanceTo(centre) < 1e-3;
    if (there) return;
    this.landed = false;
    const half = spineFrameHalf(spines.radii[spine], this.width / Math.max(this.height, 1));
    this.cut.radius = spines.radii[spine];
    this.cut.frame = half;
    const distance = keepDistance ? undefined : distanceFor(half, FOV);
    this.flyTo({ orientation, target: centre, distance }, () => {
      this.landed = this.selection.spine === spine;
      if (this.landed) {
        this.cut.on = true;
        this.lastWork = performance.now();
      }
      this.invalidate();
    });
  }

  /** Whether a spine in focus turns about its axis; one already landed on turns at the distance it is seen from. */
  setSpineSpin(on: boolean): void {
    this.spinChoice = on;
    this.spinPaused = false;
    const spine = this.selection.spine;
    if (on && spine !== null && this.landed) this.focusSpine(spine, true);
    this.invalidate();
  }

  /** The current frame on a canvas of its own, over the background the page shows behind the view. */
  capture(): HTMLCanvasElement {
    this.beforeDraw(false);
    this.draw(false);
    const source = this.renderer.domElement;
    const frame = document.createElement('canvas');
    frame.width = source.width;
    frame.height = source.height;
    const ctx = frame.getContext('2d');
    if (!ctx) return frame;
    const [top, bottom] = backgroundStops(this.look, this.dark);
    const gradient = ctx.createLinearGradient(0, 0, 0, frame.height);
    gradient.addColorStop(0, top);
    gradient.addColorStop(1, bottom);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, frame.width, frame.height);
    ctx.drawImage(source, 0, 0);
    return frame;
  }

  /** The look's background, top and bottom, as the view draws it now. */
  backgroundStops(): [string, string] {
    return backgroundStops(this.look, this.dark);
  }

  // ---------------------------------------------------------------------------
  // Full detail where spines are large on the screen

  private scheduleDetail(): void {
    if (this.detailTimer !== null) clearTimeout(this.detailTimer);
    if (performance.now() - this.detailLast > DETAIL_EVERY_MS) this.updateDetail();
    else this.detailTimer = setTimeout(() => this.updateDetail(), DETAIL_SETTLE_MS);
  }

  private updateDetail(): void {
    if (this.detailTimer !== null) clearTimeout(this.detailTimer);
    this.detailTimer = null;
    const now = performance.now();
    this.detailLast = now;
    const spines = this.spines;
    if (!spines || this.spineMeshes.length === 0 || this.disposed) return;
    const wanted: { s: number; px: number }[] = [];
    if (this.detailOn && this.fetchFull) {
      const camera = this.camera;
      camera.updateMatrixWorld();
      const frustum = new THREE.Frustum().setFromProjectionMatrix(
        new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      );
      const sphere = new THREE.Sphere();
      const perUm = 1 / this.umPerPixel();
      for (let s = 0; s < spines.radii.length; s++) {
        if (this.state?.spines.image.data[s * 4 + 3] === 0 || spines.radii[s] <= 0) continue;
        sphere.center.fromArray(spines.centres, s * 3);
        sphere.radius = spines.radii[s];
        if (!frustum.intersectsSphere(sphere)) continue;
        const px = 2 * sphere.radius * perUm;
        if (px >= DETAIL_PX || (px >= DETAIL_PX * DETAIL_KEEP && this.detailMeshes.has(s)))
          wanted.push({ s, px });
      }
    }
    wanted.sort((a, b) => b.px - a.px);
    const keep = new Set<number>();
    let budget = DETAIL_BUDGET;
    for (const { s } of wanted) {
      const t = spines.fullTriangles[s];
      if (t > budget) break;
      budget -= t;
      keep.add(s);
    }
    let changed = false;
    for (const s of [...this.detailMeshes.keys()]) {
      if (keep.has(s)) continue;
      this.dropDetail(s);
      changed = true;
    }
    const fetch: number[] = [];
    let nextRetry = Number.POSITIVE_INFINITY;
    for (const s of keep) {
      if (this.detailMeshes.has(s)) continue;
      const surface = this.detailCache.get(s);
      if (surface) {
        this.addDetail(s, surface);
        changed = true;
      } else if (!this.detailGone && !this.detailPending.has(s)) {
        const retryAt = this.detailRetryAt.get(s) ?? 0;
        if (retryAt <= now) fetch.push(s);
        else nextRetry = Math.min(nextRetry, retryAt);
      }
    }
    if (nextRetry < Number.POSITIVE_INFINITY)
      this.detailTimer = setTimeout(() => this.updateDetail(), nextRetry - now);
    if (changed && this.state) {
      this.state.swapped.needsUpdate = true;
      this.invalidate();
    }
    if (fetch.length === 0 || !this.fetchFull) return;
    for (const s of fetch) this.detailPending.add(s);
    this.fetchFull(fetch)
      .then((got) => {
        for (const { spine, surface } of got) this.cacheDetail(spine, surface);
      })
      .catch((e: unknown) => {
        if (this.disposed) return;
        this.detailGone ||= isPackGone(e);
        const retryAt = performance.now() + DETAIL_RETRY_MS;
        for (const s of fetch) this.detailRetryAt.set(s, retryAt);
        logError('Could not fetch spines at full detail', e);
      })
      .finally(() => {
        for (const s of fetch) this.detailPending.delete(s);
        if (!this.disposed) this.updateDetail();
      });
  }

  private cacheDetail(s: number, surface: TSurface): void {
    this.detailCache.delete(s);
    this.detailCache.set(s, surface);
    this.detailCached += surface.indices.length / 3;
    for (const [old, kept] of this.detailCache) {
      if (this.detailCached <= DETAIL_CACHE) break;
      if (this.detailMeshes.has(old)) continue;
      this.detailCache.delete(old);
      this.detailCached -= kept.indices.length / 3;
    }
  }

  private addDetail(s: number, surface: TSurface): void {
    const g = surfaceGeometry(surface, false);
    const ids = new THREE.BufferAttribute(
      new Float32Array(surface.positions.length / 3).fill(s),
      1
    );
    g.setAttribute('spineId', ids.onUpload(releaseArray));
    const mesh = placedMesh(g, this.detailMaterial);
    mesh.visible = !this.spineOff[s];
    this.inner.add(mesh);
    this.detailMeshes.set(s, mesh);
    if (this.state) this.state.swapped.image.data[s] = 255;
  }

  private dropDetail(s: number): void {
    const mesh = this.detailMeshes.get(s);
    if (!mesh) return;
    this.inner.remove(mesh);
    mesh.geometry.dispose();
    this.detailMeshes.delete(s);
    if (this.state) this.state.swapped.image.data[s] = 0;
  }
}
