import * as THREE from 'three';
import { match } from 'ts-pattern';

import {
  BACKGROUNDS,
  BRAIN_ANGLES,
  BrainBackground,
  ColorTone,
  DEFAULT_BRAIN_LOOK,
  Hemisphere,
  LOOKS,
  NO_VALUE_COLOR,
} from '@/features/brain-atlas-viewer/constants';
import { CellLight } from '@/features/brain-atlas-viewer/engine/cell-light';
import { fitAround, freeShare } from '@/features/brain-atlas-viewer/engine/fit-around';
import {
  glassMaterial,
  type IGlassUniforms,
  type ILookUniforms,
  type ITissueUniforms,
  idMaterial,
  setDissolves,
  setXray,
  tissueMaterial,
  tissueUniforms,
  vivid,
} from '@/features/brain-atlas-viewer/engine/materials';
import { RegionMark } from '@/features/brain-atlas-viewer/engine/region-mark';
import { Stage } from '@/features/brain-atlas-viewer/engine/stage';
import { Tweens } from '@/features/brain-atlas-viewer/engine/tweens';
import {
  areDark,
  calmColor,
  chooseHemisphere,
  isOuter,
  outerness,
  radiusMap,
} from '@/features/brain-atlas-viewer/helpers';
import { orientationFrom } from '@/features/viewer-3d/engine/gizmo';
import { placeCamera, type TCameraPose } from '@/features/viewer-3d/engine/rotation';
import { MAX_PIXEL_RATIO, SceneView } from '@/features/viewer-3d/engine/scene-view';

import type {
  IAppearance,
  IAtlasPresentation,
  IBrainPart,
  IBrainPicture,
  IBrainSurface,
  ICellVolume,
  IHoveredPart,
  IPointedRegion,
  IShownPart,
  IWorldView,
  TBrainAngle,
  TColorTone,
} from '@/features/brain-atlas-viewer/types';

const REST_DISTANCE = 2.3;
const NEAREST = 0.25;
const FARTHEST = 1.7;
const WHOLE = 1.05;
const SOLID_GLASS = 0.4;
const RESIZE_SETTLES_MS = 150;
const canvasSize = new THREE.Vector2();
const SPANNING_RADIUS = 0.85;
const CLICK_PX = 5;
const HOVER_EVERY_MS = 60;
const SLOW_FRAME_MS = 22;
const MOTION_RATIO = 1.5;
const MOTION_SCALES = [1, 0.8, 0.65, 0.5];
const CLOSEST_FOCUS = 0.34;
const REVEAL_MS = 650;
const SPIN_SPEED = 2.4;
const PICTURE = { side: 2560, ratio: 4 };
const FREE_MARGIN = { x: 40, y: 76 };
const WORLD = { closer: 0.86, turn: 50, spread: 0.3, tint: 0.68, light: 0.16, frost: 0.12 };
const PREVIEW_FILL = 0.86;
const GRAY = '#B9C0CA';
const ANCHOR_SAMPLES = 600;

interface IDrawnPart {
  part: IBrainPart;
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  uniforms: ITissueUniforms;
  fine: number;
  outerness: number;
  key: string;
}

export interface IBrainViewOptions {
  presentation: IAtlasPresentation;
  background: string;
  fills: boolean;
  interactive: boolean;
  onHover: (part: IHoveredPart | null) => void;
  onEnter: (part: IBrainPart | null) => void;
  onPick: (part: IBrainPart) => void;
  onCameraMove: () => void;
}

function geometryOf({ positions, normals, indices }: IBrainSurface): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  const packed = new THREE.InterleavedBuffer(normals, 4);
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.InterleavedBufferAttribute(packed, 3, 0, true));
  geometry.setAttribute('fold', new THREE.InterleavedBufferAttribute(packed, 1, 3, true));
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const spansBrain = ({ mesh }: IDrawnPart) =>
  (mesh.geometry.boundingSphere?.radius ?? 0) > SPANNING_RADIUS;

const UP = new THREE.Vector3(0, 1, 0);

function hasDarkCorner(context: CanvasRenderingContext2D): boolean {
  const { width, height } = context.canvas;
  const [w, h] = [Math.ceil(width * 0.25), Math.ceil(height * 0.08)];
  const { data } = context.getImageData(width - w, height - h, w, h);
  return areDark(data);
}

function facing(eye: THREE.Vector3): THREE.Quaternion {
  const matrix = new THREE.Matrix4().lookAt(eye, new THREE.Vector3(), UP);
  return new THREE.Quaternion().setFromRotationMatrix(matrix);
}

export class BrainView extends SceneView {
  private renderer: THREE.WebGLRenderer;

  private stage: Stage;

  private anatomy = new THREE.Scene();

  private glassScene = new THREE.Scene();

  private shared: ILookUniforms = {
    uCut: { value: WHOLE },
    uSheen: { value: 1 },
    uGrooves: { value: 1 },
    uXray: { value: 0 },
  };

  private glassUniforms: IGlassUniforms = {
    uCut: this.shared.uCut,
    uHalf: { value: 0 },
    uPale: { value: 0 },
    uStrength: { value: 0 },
  };

  private glassSurface = glassMaterial(this.glassUniforms);

  private ids = idMaterial({ uCut: this.shared.uCut });

  private cells = new CellLight(this.shared);

  private mark = new RegionMark(this.shared);

  private appearance: IAppearance = {
    look: LOOKS[DEFAULT_BRAIN_LOOK],
    background: BACKGROUNDS[BrainBackground.Blue],
    colors: null,
  };

  private glassOn = false;

  private world: IWorldView | null = null;

  private lens = new THREE.Vector2();

  private spread = 0;

  private spreadFrom = new THREE.Vector3();

  private isWhole = true;

  private settled: { hasCells: boolean } | null = null;

  private shell: { solid: IDrawnPart; glass: THREE.Mesh } | null = null;

  private shellRadius: Float32Array | null = null;

  private outline: Float32Array | null = null;

  private parts: IDrawnPart[] = [];

  private leaving = new Set<IDrawnPart>();

  private tweens: Tweens;

  private isStill: boolean;

  private focus = {
    target: new THREE.Vector3(),
    orientation: new THREE.Quaternion(),
    distance: 1,
  };

  private hovered: IDrawnPart | null = null;

  private pointed: IPointedRegion | null = null;

  private anchor: { mesh: THREE.Mesh; at: THREE.Vector3 } | null = null;

  private lit = new Set<IDrawnPart>();

  private isMarked = false;

  private label: IHoveredPart | null = null;

  private pointer: { x: number; y: number; at: number } | null = null;

  private pressedAt: { x: number; y: number } | null = null;

  private picking = false;

  private hoveredAt = 0;

  private pickTarget = new THREE.WebGLRenderTarget(1, 1);

  private serial = 0;

  private motionLevel = 0;

  private busy = false;

  private reshapes = false;

  private movedFrameAt: number | null = null;

  private hasDrawnShell = false;

  private held: (() => TCameraPose) | null = () => this.restPose();

  constructor(
    container: HTMLElement,
    private readonly options: IBrainViewOptions
  ) {
    const renderer = new THREE.WebGLRenderer({
      antialias: false,
      depth: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1;
    super(container, renderer.domElement);
    this.renderer = renderer;
    this.isStill = prefersReducedMotion();
    this.tweens = new Tweens(this.isStill);
    this.setProjection('perspective');
    this.bounds.set(new THREE.Vector3(-1, -1, -1), new THREE.Vector3(1, 1, 1));
    this.stage = new Stage(renderer);
    this.scene.add(this.anatomy);
    this.applyLook(1);

    this.controls.enablePan = false;
    this.controls.autoRotateSpeed = SPIN_SPEED;
    this.controls.addEventListener('start', this.onGesture);
    const canvas = renderer.domElement;
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('pointerleave', this.onPointerLeave);
    canvas.addEventListener('webglcontextrestored', this.onContextRestored);
    this.fitCanvas();
    this.focus.orientation = facing(this.restEye());
    this.setCamera(this.restPose());
    this.invalidate();
  }

  get hasShell(): boolean {
    return this.shell !== null;
  }

  get partIds(): string[] {
    return this.parts.map(({ part }) => part.id);
  }

  setShell({
    surface,
    name,
    isArriving,
  }: {
    surface: IBrainSurface;
    name: string;
    isArriving: boolean;
  }) {
    if (this.shell) return;
    const solid = this.drawnPart(
      { id: '', name, color: this.options.presentation.tint },
      surface,
      1
    );
    const glass = new THREE.Mesh(solid.mesh.geometry, this.glassSurface);
    glass.visible = false;
    this.shell = { solid, glass };
    this.shellRadius = radiusMap(surface.positions);
    if (this.options.fills) this.outline = surface.positions;
    this.scene.add(solid.mesh);
    this.glassScene.add(glass);
    if (!isArriving) this.setStill(true);
    this.reveal(solid, 0);
    this.showGlass(false, 0);
    if (this.isStill) return;
    const rest = this.restPose();
    this.setCamera({
      ...rest,
      orientation: facing(this.restEye(40, 6)),
      distance: rest.distance * 1.18,
    });
    this.flyTo(rest, undefined, 1500);
  }

  startRegion() {
    this.setHovered(null);
    this.glassUniforms.uHalf.value = 0;
    this.settled = null;
    this.showCells(false, 350);
    this.moveCut(WHOLE, 500);
  }

  showParts(shown: IShownPart[]) {
    const ms = this.hasDrawnShell ? REVEAL_MS : 0;
    const here = new Map(this.parts.map((drawn) => [drawn.part.id, drawn]));
    const next = shown.map(({ part, surface }) => ({
      isNew: !here.has(part.id),
      drawn: here.get(part.id) ?? this.newPart(part, surface),
    }));
    const staying = new Set(next.map(({ drawn }) => drawn));
    const hasNew = next.some(({ isNew }) => isNew);
    for (const drawn of this.parts) {
      if (!staying.has(drawn)) this.leave(drawn, hasNew ? ms : 0);
    }
    this.parts = next.map(({ drawn }) => drawn);
    for (const { isNew, drawn } of next) if (isNew) this.reveal(drawn, ms);
    this.showGlass(this.parts.length > 0, ms);
    if (this.pointed) this.pointAt(this.pointed);
  }

  pointAt(pointed: IPointedRegion | null) {
    this.pointed = pointed;
    const parts = this.parts.filter(({ part }) => pointed?.within.has(part.id));
    this.anchor = this.anchorOf(parts);
    if (pointed && parts.length > 0) {
      this.mark.setParts(parts, this.colorsOf(pointed.part).own);
    }
    this.showHover();
  }

  focusRegion(isWhole: boolean) {
    this.isWhole = isWhole;
    this.focusOn(isWhole);
  }

  settleRegion({ cells }: { cells: ICellVolume | null }) {
    this.cells.setCells(cells);
    this.settled = { hasCells: cells !== null };
    this.showInside(350);
    this.setStill(prefersReducedMotion());
    this.invalidate();
  }

  setAppearance(appearance: IAppearance) {
    const { look, background, colors } = this.appearance;
    if (
      appearance.look === look &&
      appearance.background === background &&
      appearance.colors === colors
    )
      return;
    this.appearance = appearance;
    this.applyLook(this.hasShell ? 600 : 1);
    const drawn = [...this.parts, ...this.leaving, ...(this.shell ? [this.shell.solid] : [])];
    for (const one of drawn) this.paint(one, this.hasShell ? 600 : 1);
    if (this.settled) this.showInside();
    else this.showGlass(this.glassOn);
  }

  setWorld(world: IWorldView | null) {
    const before = this.world;
    const isSame =
      before?.color === world?.color &&
      before?.covered.x === world?.covered.x &&
      before?.covered.y === world?.covered.y;
    if (isSame) return;
    this.world = world;
    this.tintBackdrop(1400);
    const isMoving = (before === null) !== (world === null);
    const { x, y } = world?.covered ?? { x: 0, y: 0 };
    const from = this.lens.clone();
    const to = new THREE.Vector2(x / 2, y / 2);
    if (!from.equals(to)) {
      this.tweens.forget('lens');
      this.fade('lens', 0, 1, 1500, (value) => {
        this.lens.lerpVectors(from, to, value);
        this.fitLens();
      });
    }
    if (isMoving) {
      this.showGlass(this.glassOn);
      this.fade('spread', 0, world ? 1 : 0, 1700, (value) => {
        this.spread = value;
        for (const drawn of this.parts) this.placePart(drawn);
      });
    }
    if (this.settled) this.fly(1900, world ? -0.35 : 0.25);
  }

  override setSpin(on: boolean) {
    if (on) this.held = null;
    super.setSpin(on);
  }

  resetCamera() {
    this.held = () => this.restPose();
    this.flyTo(this.restPose(), undefined, this.isStill ? 1 : 700);
  }

  showWhole() {
    this.held = () => this.wholePose();
    const pose = this.wholePose();
    this.controls.maxDistance = Math.max(this.controls.maxDistance, pose.distance);
    this.flyTo(pose, undefined, this.isStill ? 1 : 900);
  }

  lookFrom(angle: TBrainAngle) {
    this.held = null;
    const { eye, up, away } = BRAIN_ANGLES[angle];
    const rest = this.restPose();
    const orientation = orientationFrom(new THREE.Vector3(...eye), new THREE.Vector3(...up));
    this.flyTo(
      { target: rest.target, distance: rest.distance * away, orientation },
      undefined,
      this.isStill ? 1 : 900
    );
  }

  capture(): IBrainPicture {
    const { renderer, width, height } = this;
    const { x, y } = this.world?.covered ?? { x: 0, y: 0 };
    const usual = renderer.getPixelRatio();
    const ratio = Math.max(
      usual,
      Math.min(PICTURE.ratio, PICTURE.side / Math.max(width, height, 1))
    );
    renderer.setPixelRatio(ratio);
    this.paintStage(false, ratio);
    const image = document.createElement('canvas');
    image.width = Math.round(this.canvas.width * (1 - x));
    image.height = Math.round(this.canvas.height * (1 - y));
    const context = image.getContext('2d');
    context?.drawImage(this.canvas, 0, 0);
    renderer.setPixelRatio(usual);
    this.paintStage(false, usual);
    return { image, isDark: !!context && hasDarkCorner(context) };
  }

  protected override sizeStage(width: number, height: number) {
    this.stage?.setSize(width, height);
    this.fitLens();
    if (!this.hasDrawnShell) return;
    this.tweens.forget('size');
    this.tweens.to('size', { from: 0, to: 1, ms: RESIZE_SETTLES_MS, apply: () => {} });
  }

  protected override frameChanged() {
    if (!this.held) return;
    const pose = this.held();
    if (!this.retarget(pose)) this.setCamera(pose);
  }

  protected override animate(loop: (() => void) | null) {
    this.renderer.setAnimationLoop(loop);
  }

  protected override work(): boolean {
    const busy = this.tweens.step();
    if (busy || this.busy) this.invalidate();
    this.reshapes = this.tweens.reshapes;
    this.busy = busy;
    return busy;
  }

  protected override draw(cameraMoves: boolean) {
    const moving = cameraMoves || this.reshapes;
    this.keepPace(moving);
    this.paintStage(moving, this.ratio(moving));
    this.hasDrawnShell = this.hasShell;
    if (this.anchor) this.showLabel();
    if (this.pointer) this.hover();
  }

  private paintStage(moving: boolean, ratio: number) {
    this.renderer.getSize(canvasSize);
    if (canvasSize.x !== this.width || canvasSize.y !== this.height) {
      this.renderer.setSize(this.width, this.height, false);
    }
    this.setDetail(moving && this.motionLevel >= 1);
    this.stage.draw(
      {
        anatomy: this.scene,
        glass: this.glassScene,
        camera: this.camera,
        cells: this.cells,
        mark: this.mark,
        moving,
      },
      ratio
    );
  }

  private ratio(moving: boolean): number {
    const ratio = this.renderer.getPixelRatio();
    if (!moving) return ratio;
    return Math.min(ratio, MOTION_RATIO) * MOTION_SCALES[Math.floor(this.motionLevel)];
  }

  private keepPace(moving: boolean) {
    const now = performance.now();
    if (moving && this.movedFrameAt !== null && now - this.movedFrameAt > SLOW_FRAME_MS) {
      this.motionLevel = Math.min(MOTION_SCALES.length - 1, this.motionLevel + 0.2);
    }
    this.movedFrameAt = moving ? now : null;
  }

  private setDetail(isCoarse: boolean) {
    const drawn = this.shell ? [...this.parts, this.shell.solid] : this.parts;
    for (const { mesh, fine } of drawn) {
      const { geometry } = mesh;
      const coarse = (geometry.index?.count ?? fine) - fine;
      if (isCoarse && coarse > 0) geometry.setDrawRange(fine, coarse);
      else geometry.setDrawRange(0, fine);
    }
  }

  private drawIds() {
    this.setDetail(true);
    this.anatomy.overrideMaterial = this.ids;
    this.renderer.render(this.anatomy, this.camera);
    this.anatomy.overrideMaterial = null;
  }

  private fitLens() {
    const { width, height, lens } = this;
    const camera = this.camera;
    if (lens.x === 0 && lens.y === 0) camera.clearViewOffset();
    else camera.setViewOffset(width, height, lens.x * width, lens.y * height, width, height);
  }

  private showInside(delay = 0) {
    const { look, colors } = this.appearance;
    const withCells = !!this.settled?.hasCells && look.cells && !colors;
    const hemisphere =
      look.xray || this.options.presentation.isSolid || this.options.fills
        ? Hemisphere.Closed
        : chooseHemisphere(
            this.parts.map((drawn) => drawn.outerness),
            withCells
          );
    for (const drawn of this.parts) {
      const opens =
        hemisphere === Hemisphere.All ||
        (hemisphere === Hemisphere.Outer && (isOuter(drawn.outerness) || spansBrain(drawn)));
      this.fade(`${drawn.key}:opens`, 0, opens ? 1 : 0, 900, (value) => {
        drawn.uniforms.uOpens.value = value;
        this.refit(drawn);
      });
    }
    const isOpen = hemisphere !== Hemisphere.Closed;
    this.glassUniforms.uHalf.value = this.isWhole && isOpen ? 1 : 0;
    this.showGlass(this.parts.length > 0);
    this.moveCut(isOpen ? 0 : WHOLE, 1700, delay);
    this.showCells(withCells, withCells ? 1700 : 500, delay);
  }

  private showCells(on: boolean, ms: number, delay = 0) {
    this.fade(
      'glow',
      0,
      on ? 1 : 0,
      ms,
      (value) => {
        this.cells.glow = value;
      },
      delay
    );
  }

  private applyLook(ms: number) {
    const { look, background } = this.appearance;
    this.shared.uXray.value = look.xray ? 1 : 0;
    this.cells.isCalm = look.tone === ColorTone.Calm;
    const uniforms = this.stage.uniforms;
    uniforms.uInk.value = look.ink;
    uniforms.uXray.value = look.xray ? 1 : 0;
    const isFrosted = background.isFrosted && look.ink === 0;
    uniforms.uSpread.value.set(...look.spread);
    const eased: [string, { value: number }, number][] = [
      ['sheen', this.shared.uSheen, look.sheen],
      ['grooves', this.shared.uGrooves, look.grooves],
      ['bloom', uniforms.uGlow, isFrosted ? 0 : look.glow],
      ['frost', uniforms.uFrost, isFrosted ? 1 : 0],
      [
        'pale',
        this.glassUniforms.uPale,
        look.tone === ColorTone.Own || look.tone === ColorTone.Calm ? 0 : 1,
      ],
    ];
    for (const [name, uniform, to] of eased) {
      this.tint(`look:${name}`, uniform.value, to, ms, (value) => {
        uniform.value = value;
      });
    }
    this.tintBackdrop(ms);
  }

  private tintBackdrop(ms: number) {
    const { look, background } = this.appearance;
    const own = look.backdrop ?? this.options.background;
    const color = new THREE.Color(look.ink === 0 ? (background.backdrop ?? own) : own);
    if (this.world && look.ink === 0 && !background.isNeutral) {
      const tint = vivid(this.world.color);
      if (background.isFrosted) color.lerp(tint, WORLD.frost);
      else color.lerp(tint.multiplyScalar(WORLD.light), WORLD.tint);
    }
    this.blend('backdrop', this.stage.uniforms.uBackdrop.value, color, ms);
  }

  private blend(name: string, color: THREE.Color, to: THREE.Color, ms: number) {
    const from = color.clone();
    this.tweens.forget(name);
    this.tint(name, 0, 1, ms, (value) => {
      color.lerpColors(from, to, value);
    });
  }

  private colorsOf({ id, color }: IBrainPart): { shown: THREE.Color; own: THREE.Color } {
    const { look, colors } = this.appearance;
    if (colors && id) {
      const measured = new THREE.Color(colors.get(id) ?? NO_VALUE_COLOR);
      return { shown: measured, own: measured };
    }
    const own = vivid(look.tone === ColorTone.Calm ? calmColor(color) : color);
    return { shown: this.toneOf(look.tone) ?? own, own };
  }

  private toneOf(tone: TColorTone): THREE.Color | null {
    return match(tone)
      .with(ColorTone.Own, ColorTone.Calm, () => null)
      .with(ColorTone.Tint, () => vivid(this.options.presentation.tint))
      .with(ColorTone.Gray, () => new THREE.Color(GRAY))
      .exhaustive();
  }

  private paint(drawn: IDrawnPart, ms: number) {
    const { shown, own } = this.colorsOf(drawn.part);
    drawn.uniforms.uOwn.value.copy(own);
    this.blend(`${drawn.key}:color`, drawn.uniforms.uColor.value, shown, ms);
    setXray(drawn.mesh.material, this.appearance.look.xray);
  }

  private refit({ mesh, uniforms }: IDrawnPart) {
    setDissolves(mesh.material, uniforms.uOpens.value > 0 || uniforms.uReveal.value < 1);
  }

  private placePart({ mesh }: IDrawnPart) {
    mesh.position.set(0, 0, 0);
    if (this.spread === 0 || !mesh.geometry.boundingSphere) return;
    const from = mesh.geometry.boundingSphere.center.clone().sub(this.spreadFrom);
    mesh.position.addScaledVector(from, WORLD.spread * this.spread);
  }

  private moveSpread(centre: THREE.Vector3) {
    const from = this.spreadFrom.clone();
    this.tweens.forget('centre');
    this.fade('centre', 0, 1, this.spread > 0 ? 900 : 0, (value) => {
      this.spreadFrom.lerpVectors(from, centre, value);
      for (const drawn of this.parts) this.placePart(drawn);
    });
  }

  private setStill(still: boolean) {
    this.isStill = still;
    this.tweens.instant = still;
  }

  private restEye(turned = 0, raised = 0): THREE.Vector3 {
    const { azimuth, elevation } = this.options.presentation;
    return new THREE.Vector3().setFromSphericalCoords(
      1,
      THREE.MathUtils.degToRad(90 - elevation - raised),
      THREE.MathUtils.degToRad(azimuth + turned)
    );
  }

  private restPose(): TCameraPose {
    return this.filledPose() ?? this.usualPose();
  }

  private filledPose(): TCameraPose | null {
    if (!this.outline || !this.isWhole) return null;
    return this.fittedPose(this.outline, this.focus.orientation, PREVIEW_FILL, PREVIEW_FILL);
  }

  private wholePose(): TCameraPose {
    if (!this.shell) return this.restPose();
    const { x, y } = this.world?.covered ?? { x: 0, y: 0 };
    return this.fittedPose(
      this.shell.solid.mesh.geometry.getAttribute('position').array as Float32Array,
      facing(this.restEye()),
      freeShare(this.width, x, FREE_MARGIN.x),
      freeShare(this.height, y, FREE_MARGIN.y)
    );
  }

  private fittedPose(
    points: Float32Array,
    orientation: THREE.Quaternion,
    wide: number,
    tall: number
  ): TCameraPose {
    const { elements } = this.camera.projectionMatrix;
    return {
      orientation: orientation.clone(),
      ...fitAround(points, orientation, wide / elements[0], tall / elements[5]),
    };
  }

  private usualPose(): TCameraPose {
    const { world } = this;
    const { x, y } = world?.covered ?? { x: 0, y: 0 };
    const narrow = Math.max(1 / (1 - y), this.height / (this.width * (1 - x)));
    const { target, orientation, distance } = this.focus;
    const turn = new THREE.Quaternion();
    if (world) turn.setFromAxisAngle(UP, THREE.MathUtils.degToRad(WORLD.turn));
    return {
      orientation: orientation.clone().premultiply(turn),
      target: target.clone(),
      distance:
        (REST_DISTANCE * narrow * distance * (world ? WORLD.closer : 1)) /
        (this.options.presentation.zoom ?? 1),
    };
  }

  private setCamera({ orientation, target, distance }: TCameraPose) {
    this.controls.minDistance = distance * NEAREST;
    this.controls.maxDistance = (distance * FARTHEST) / this.focus.distance;
    placeCamera(this.controls, orientation, target, distance);
    this.invalidate();
  }

  private focusOn(isWhole: boolean) {
    const box = new THREE.Box3();
    if (!isWhole) {
      for (const { mesh } of this.parts) {
        if (mesh.geometry.boundingBox) box.union(mesh.geometry.boundingBox);
      }
    }
    const isFar = box.isEmpty();
    const radius = isFar ? 1 : box.getSize(new THREE.Vector3()).length() / 2;
    const distance = isFar ? 1 : Math.min(1, Math.max(CLOSEST_FOCUS, 0.2 + 0.85 * radius));
    const centre = isFar ? new THREE.Vector3() : box.getCenter(new THREE.Vector3());
    const eye = this.restEye();
    if (!isFar) {
      eye.multiplyScalar(0.6).add(centre.clone().multiplyScalar(1.1));
      eye.y = Math.min(eye.y, 1.6 * Math.hypot(eye.x, eye.z));
      eye.normalize();
    }
    this.focus = {
      target: centre.clone().multiplyScalar(1 - distance ** 3),
      orientation: facing(eye),
      distance,
    };
    this.moveSpread(centre);
    this.fly();
  }

  private fly(least = 900, lift?: number) {
    this.held = () => this.restPose();
    const rest = this.restPose();
    const camera = this.camera;
    const turned = camera.quaternion.angleTo(rest.orientation);
    const gone = this.controls.target.distanceTo(rest.target);
    const zoomed = Math.abs(
      Math.log(rest.distance / camera.position.distanceTo(this.controls.target))
    );
    if (turned + gone + zoomed < 1e-3) return;
    if (this.isStill) {
      this.setCamera(rest);
      return;
    }
    const way = Math.min(1, turned / Math.PI + 0.7 * gone + 0.4 * zoomed);
    this.controls.minDistance = rest.distance * NEAREST;
    this.controls.maxDistance = (rest.distance * FARTHEST) / this.focus.distance;
    this.flyTo(rest, undefined, least + 1500 * way, lift ?? 0.45 * way);
  }

  private drawnPart(part: IBrainPart, surface: IBrainSurface, outer: number): IDrawnPart {
    const uniforms = tissueUniforms(this.shared);
    const mesh = new THREE.Mesh(geometryOf(surface), tissueMaterial(uniforms));
    this.serial += 1;
    const drawn = {
      part,
      mesh,
      uniforms,
      fine: surface.fine,
      outerness: outer,
      key: `part-${this.serial}`,
    };
    this.paint(drawn, 1);
    mesh.onBeforeRender = (_renderer, _scene, _camera, _geometry, material) => {
      if (material !== this.ids) return;
      const id = this.parts.indexOf(drawn) + 1;
      this.ids.uniforms.uId.value.set((id & 255) / 255, (id >> 8) / 255, 0, 1);
      this.ids.uniforms.uOpens.value = uniforms.uOpens.value;
      this.ids.uniforms.uReveal.value = uniforms.uReveal.value;
      this.ids.uniformsNeedUpdate = true;
    };
    return drawn;
  }

  private newPart(part: IBrainPart, surface: IBrainSurface): IDrawnPart {
    const drawn = this.drawnPart(
      part,
      surface,
      this.shellRadius ? outerness(surface.positions, this.shellRadius) : 1
    );
    this.anatomy.add(drawn.mesh);
    this.placePart(drawn);
    return drawn;
  }

  private reveal(drawn: IDrawnPart, ms: number) {
    this.fade(`${drawn.key}:reveal`, 0, 1, ms, (value) => {
      drawn.uniforms.uReveal.value = value;
      this.refit(drawn);
    });
  }

  private fade(
    name: string,
    from: number,
    to: number,
    ms: number,
    apply: (value: number) => void,
    delay = 0,
    done?: () => void
  ) {
    this.tweens.to(name, { from, to, ms, delay, apply, done });
    this.invalidate();
  }

  private tint(name: string, from: number, to: number, ms: number, apply: (value: number) => void) {
    this.tweens.to(name, { from, to, ms, apply, isColor: true });
    this.invalidate();
  }

  private moveCut(to: number, ms: number, delay = 0) {
    this.fade(
      'cut',
      WHOLE,
      to,
      ms,
      (value) => {
        this.shared.uCut.value = value;
      },
      delay
    );
  }

  private leave(drawn: IDrawnPart, delay = 0) {
    this.leaving.add(drawn);
    const { material } = drawn.mesh;
    material.polygonOffset = true;
    material.polygonOffsetFactor = 2;
    material.polygonOffsetUnits = 4;
    this.fade(
      `${drawn.key}:reveal`,
      1,
      0,
      450,
      (value) => {
        drawn.uniforms.uReveal.value = value;
        this.refit(drawn);
      },
      delay,
      () => {
        this.leaving.delete(drawn);
        this.discard(drawn);
      }
    );
  }

  private discard({ mesh, key }: IDrawnPart) {
    mesh.removeFromParent();
    mesh.geometry.dispose();
    mesh.material.dispose();
    for (const name of ['reveal', 'hover', 'color', 'opens']) this.tweens.forget(`${key}:${name}`);
  }

  private showGlass(on: boolean, ms = 900) {
    const { shell } = this;
    if (!shell) return;
    this.glassOn = on;
    const { glass } = this.appearance.look;
    const isCovered = on && this.options.fills;
    const strength = isCovered ? 0 : glass * (on ? 1 : SOLID_GLASS) * (this.world ? 0.3 : 1);
    this.fade('glass', 0, strength, ms, (value) => {
      this.glassUniforms.uStrength.value = value;
      shell.glass.visible = value > 0;
    });
    this.fade(`${shell.solid.key}:reveal`, 1, on ? 0 : 1, ms, (value) => {
      shell.solid.uniforms.uReveal.value = value;
      shell.solid.mesh.visible = value > 0;
      this.refit(shell.solid);
    });
  }

  private setHovered(drawn: IDrawnPart | null) {
    if (drawn !== this.hovered) this.options.onEnter(drawn?.part ?? null);
    this.hovered = drawn;
    this.canvas.style.cursor = drawn ? 'pointer' : '';
    this.showHover();
  }

  private showHover() {
    const { pointed, hovered } = this;
    const isMarked = !hovered && this.anchor !== null;
    if (isMarked !== this.isMarked) {
      this.isMarked = isMarked;
      this.tint('mark', 0, isMarked ? 1 : 0, 160, (value) => {
        this.mark.strength = value;
      });
    }
    this.light(
      this.parts.filter((one) => (hovered ? one === hovered : pointed?.within.has(one.part.id)))
    );
    this.showLabel();
  }

  private light(parts: IDrawnPart[]) {
    const next = new Set(parts);
    for (const one of new Set([...this.lit, ...next])) {
      const to = next.has(one) ? 1 : 0;
      if (this.lit.has(one) === next.has(one)) continue;
      this.tint(`${one.key}:hover`, 1 - to, to, 160, (value) => {
        one.uniforms.uHover.value = value;
      });
    }
    this.lit = next;
  }

  private showLabel() {
    const label = this.hovered ? this.hoveredLabel() : this.pointedLabel();
    const isSame =
      label?.id === this.label?.id && label?.x === this.label?.x && label?.y === this.label?.y;
    if (isSame) return;
    this.label = label;
    this.options.onHover(label);
  }

  private hoveredLabel(): IHoveredPart | null {
    const { hovered, pointer } = this;
    return hovered && pointer ? { ...hovered.part, x: pointer.x, y: pointer.y } : null;
  }

  private pointedLabel(): IHoveredPart | null {
    const { pointed, anchor } = this;
    if (!pointed || !anchor) return null;
    const { x, y } = this.onCanvas(anchor.at.clone().add(anchor.mesh.position));
    return { ...pointed.part, x: Math.round(x), y: Math.round(y) };
  }

  private onCanvas(at: THREE.Vector3): { x: number; y: number } {
    at.project(this.camera);
    return { x: ((at.x + 1) / 2) * this.width, y: ((1 - at.y) / 2) * this.height };
  }

  private anchorOf(parts: IDrawnPart[]): { mesh: THREE.Mesh; at: THREE.Vector3 } | null {
    const places = parts.flatMap(({ mesh, uniforms }) => {
      const { uOpens, uCut } = uniforms;
      const cut = THREE.MathUtils.lerp(WHOLE, uCut.value, uOpens.value);
      const { array } = mesh.geometry.attributes.position;
      const step = 3 * Math.max(1, Math.floor((array.length * parts.length) / 3 / ANCHOR_SAMPLES));
      const found: { mesh: THREE.Mesh; at: THREE.Vector3; x: number; y: number }[] = [];
      for (let i = 0; i < array.length; i += step) {
        if (array[i] > cut) continue;
        const at = new THREE.Vector3().fromArray(array, i);
        found.push({ mesh, at, ...this.onCanvas(at.clone().add(mesh.position)) });
      }
      return found;
    });
    if (places.length === 0) return null;
    const middle = {
      x: places.reduce((sum, { x }) => sum + x, 0) / places.length,
      y: places.reduce((sum, { y }) => sum + y, 0) / places.length,
    };
    const away = ({ x, y }: { x: number; y: number }) => Math.hypot(x - middle.x, y - middle.y);
    return places.reduce((best, place) => (away(place) < away(best) ? place : best));
  }

  private onContextRestored = () => this.invalidate();

  private hover = () => {
    const now = performance.now();
    if (!this.pointer || this.picking || this.pressedAt) return;
    if (this.pointer.at <= this.hoveredAt) return;
    if (now - this.hoveredAt < HOVER_EVERY_MS) {
      this.invalidate();
      return;
    }
    this.hoveredAt = now;
    void this.pick(this.pointer).then((drawn) => {
      if (this.pointer && !this.disposed) this.setHovered(drawn);
    });
  };

  private async pick({ x, y }: { x: number; y: number }): Promise<IDrawnPart | null> {
    const camera = this.camera;
    this.picking = true;
    const parts = this.parts;
    const previous = this.renderer.getRenderTarget();
    const left = x + this.lens.x * this.width;
    const top = y + this.lens.y * this.height;
    camera.setViewOffset(this.width, this.height, left, top, 1, 1);
    this.renderer.setRenderTarget(this.pickTarget);
    this.drawIds();
    this.renderer.setRenderTarget(previous);
    this.fitLens();
    const pixel = new Uint8Array(4);
    try {
      await this.renderer.readRenderTargetPixelsAsync(this.pickTarget, 0, 0, 1, 1, pixel);
    } finally {
      this.picking = false;
    }
    return parts[pixel[0] + 256 * pixel[1] - 1] ?? null;
  }

  private placeOf({ clientX, clientY }: PointerEvent) {
    const box = this.canvas.getBoundingClientRect();
    return { x: clientX - box.left, y: clientY - box.top, at: performance.now() };
  }

  private onGesture = () => {
    this.held = null;
    this.options.onCameraMove();
  };

  private onPointerDown = (event: PointerEvent) => {
    this.pressedAt = this.placeOf(event);
    this.setHovered(null);
  };

  private onPointerMove = (event: PointerEvent) => {
    if (!this.options.interactive || event.pointerType === 'touch') return;
    this.pointer = this.placeOf(event);
    this.invalidate();
  };

  private onPointerUp = (event: PointerEvent) => {
    const from = this.pressedAt;
    this.pressedAt = null;
    if (!this.options.interactive || !from || event.button !== 0) return;
    const at = this.placeOf(event);
    if (Math.hypot(at.x - from.x, at.y - from.y) > CLICK_PX) return;
    void this.pick(at).then((drawn) => {
      if (drawn && !this.disposed) this.options.onPick(drawn.part);
    });
  };

  private onPointerLeave = () => {
    this.pointer = null;
    this.pressedAt = null;
    this.setHovered(null);
  };

  protected override disposeContent() {
    const canvas = this.renderer.domElement;
    this.controls.removeEventListener('start', this.onGesture);
    canvas.removeEventListener('pointerdown', this.onPointerDown);
    canvas.removeEventListener('pointermove', this.onPointerMove);
    canvas.removeEventListener('pointerup', this.onPointerUp);
    canvas.removeEventListener('pointerleave', this.onPointerLeave);
    canvas.removeEventListener('webglcontextrestored', this.onContextRestored);
    for (const drawn of [...this.parts, ...this.leaving]) this.discard(drawn);
    if (this.shell) this.discard(this.shell.solid);
  }

  protected override disposeStage() {
    for (const material of [this.glassSurface, this.ids]) material.dispose();
    this.cells.dispose();
    this.mark.dispose();
    this.pickTarget.dispose();
    this.stage.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
