import { isEqual } from 'es-toolkit';
import * as THREE from 'three';

import { GpuTimer, type TimerKind } from '@/features/viewer-3d/engine/gpu-timer';
import { median, WAKE_FRAMES } from '@/features/viewer-3d/engine/motion-quality';
import { SceneViewer } from '@/features/viewer-3d/engine/scene-viewer';

import { chunkPlaceholder, EmMeshLayer, type FullCallbacks } from './em-mesh-layer';
import {
  type Choice,
  type ForcedMesh,
  FrameCost,
  type MeshKind,
  MovingCost,
  type Reason,
} from './mesh-choice';
import { DEFAULT_MOTION, type MotionOptions, MotionQuality } from './motion-quality';

import type { MovingFrame } from '@/features/viewer-3d/engine/scene-viewer';
import type { PackedMesh, StandIn } from './types';

export type { FullCallbacks } from './em-mesh-layer';

/**
 * How long the uploads may take of a frame, ms, while the view moves, and while it is still, when no frame is dropped
 * that anyone would see; one chunk goes up every frame however long it takes.
 */
const UPLOAD_BUDGET_MS = { moving: 4, still: 12 };
/** At most this many of the stand-in's vertices frame the view and give the depth-coded look its range. */
const SAMPLE_POINTS = 16384;
/** The times between moving frames the frame rate is the median of. */
const INTERVALS = 30;
/** How often the frame rate is worked out while the view moves, ms: often enough to follow, seldom enough to read. */
const FPS_EVERY_MS = 250;

/** What the Debug menu shows of the view, as it changes. */
export interface ViewStatus {
  shown: MeshKind | null;
  reason: Reason | null;
  /** The stand-in's error on screen now, in device pixels. */
  errorPx: number | null;
  /** The full mesh's frame cost on the GPU, ms, a cold frame counted at what it would have cost warm. */
  frameMs: number | null;
  slow: boolean;
  /** Moving frames of the full mesh turned too slow since the view set off, as zooming out does. */
  slowMoving: boolean;
  /** What frames drawn while the view moves cost the GPU, as they are drawn now, ms. */
  movingMs: number | null;
  /** How the last frame drawn while the view moved was drawn. */
  moving: ({ mesh: MeshKind } & MovingFrame) | null;
  /** Frames a second while the view last moved. */
  movingFps: number | null;
  /** The device pixels moving frames are drawn into with frame buffers of their own, 0 without. */
  movingPixels: number;
  timer: TimerKind | null;
  /** The full mesh's chunks uploaded, and how long it took from the first to the last, ms. */
  upload: { done: number; total: number; ms: number } | null;
  /** The bytes on the GPU: the stand-in's and the full mesh's vertices and indices. */
  gpuBytes: number;
  /** The canvas's device pixels, which the frame buffers take bytes per. */
  pixels: number;
}

/**
 * An EM cell mesh on the shared scene: a coarse stand-in, drawn at once, and the full mesh, uploaded over several
 * frames. Each frame draws one of them (`MeshChooser`): the stand-in wherever its error is under about a device pixel,
 * and while the view moves where the full mesh is too slow for the GPU. Moving frames still too slow leave out the
 * occlusion, then pixels (`MotionQuality`). The meshes are an `EmMeshLayer`; a lost context drops the full mesh, and
 * the content is asked to rebuild it.
 */
export class EmMeshViewer extends SceneViewer {
  private layer: EmMeshLayer;
  private framed = false;
  private choice: Choice | null = null;
  private errorPx: number | null = null;
  private forced: ForcedMesh = 'auto';
  private motionOptions: MotionOptions = DEFAULT_MOTION;
  private cost = new FrameCost();
  private motion = new MotionQuality();
  private movingCost = new MovingCost();
  private timer: GpuTimer | null = null;
  /** Whether the frame being drawn is timed. */
  private timing = false;
  /**
   * What the frame last timed is measured for: the full mesh's cost drawn in full, cold or not, and the moving frames'.
   */
  private timed = { full: false, cold: false, moving: false, fullMoving: false };
  /**
   * What the last frame drew: the mesh, and how it was cut down while the view moved, null drawn as a still one. A frame
   * drawn otherwise is cold, as the GPU pays for the change.
   */
  private last: { mesh: MeshKind; cut: MovingFrame | null } | null = null;
  private lastMoving: ViewStatus['moving'] = null;
  /** When the last frame was drawn, for the times between moving frames, and the frame rate from them. */
  private drawnAt = 0;
  private intervals: number[] = [];
  private movingFps: number | null = null;
  private fpsAt = 0;
  private statusListeners = new Set<(status: ViewStatus) => void>();
  private rebuildListeners = new Set<() => void>();
  private contextListeners = new Set<(lost: boolean) => void>();
  private heard: ViewStatus | null = null;

  constructor(container: HTMLElement) {
    super(container, {
      surface: [],
      aoDepth: 'main-pass',
      composeAlways: true,
      powerPreference: 'high-performance',
    });
    this.chunks.name = 'em mesh';
    this.layer = new EmMeshLayer({
      parents: [this.chunks, this.outlines],
      overlay: this.scene,
      chunkMeshes: (geometry) => {
        const outline = this.looks.find((l) => l.outline)?.outline;
        return [
          [new THREE.Mesh(geometry, this.look.material)],
          outline ? [new THREE.Mesh(geometry, outline)] : [],
        ];
      },
      drawUnseen: (objects) => this.drawUnseen(objects),
      invalidate: () => this.invalidate(),
    });
    this.makeTimer();
  }

  protected override disposeContent(): void {
    this.timer?.dispose();
    this.clear();
    this.statusListeners.clear();
    this.rebuildListeners.clear();
    this.contextListeners.clear();
  }

  /** Compile the look's shaders for a chunk, before the mesh arrives. */
  prepare(): Promise<void> {
    const geo = chunkPlaceholder();
    return this.warmUp(geo).finally(() => geo.dispose());
  }

  // ---------------------------------------------------------------------------
  // Content

  /** Show the stand-in, framing the view on the first. */
  setStandIn(standIn: StandIn): void {
    this.bounds.copy(this.layer.setStandIn(standIn)).expandByScalar(standIn.errorUm);
    this.fitPoints = this.depthSample = samplePoints(standIn);
    if (!this.framed) {
      this.framed = true;
      this.resetView();
    }
    this.invalidate();
  }

  /**
   * Upload the full mesh over the next frames, and draw it once all of it is up. The stand-in itself, it is whole, and
   * ready at once. Another mesh, `clear` or a lost context drops it, which `on` is told of while it is going up.
   */
  setFull(mesh: PackedMesh, on: FullCallbacks = {}): void {
    this.layer.setFull(mesh, {
      ...on,
      ready: () => {
        // The stand-in's bounds fall short of the mesh's by up to its error.
        const box = this.layer.fullBox;
        if (box) {
          this.bounds.union(box);
          this.applyLook();
          this.cost.reset();
        }
        on.ready?.();
      },
    });
  }

  /** Drop both meshes, as for another cell. */
  clear(): void {
    this.layer.clear();
    this.framed = false;
    this.choice = null;
    this.last = null;
    this.errorPx = null;
    this.fitPoints = this.depthSample = null;
    this.invalidate();
    this.tellStatus();
  }

  protected override contextLost(): void {
    this.layer.contextLost();
    for (const listener of this.contextListeners) listener(true);
  }

  protected override contextRestored(): void {
    this.makeTimer();
    for (const listener of this.contextListeners) listener(false);
    if (!this.layer.contextRestored()) return;
    for (const listener of this.rebuildListeners) listener();
  }

  // ---------------------------------------------------------------------------
  // Frames

  // Chunks go up whether or not a frame is drawn: while the view is still, nothing on show changes until the last.
  protected override work(moving: boolean): boolean {
    if (this.layer.uploadSome(UPLOAD_BUDGET_MS[moving ? 'moving' : 'still'])) this.tellStatus();
    return this.layer.uploading;
  }

  protected override beforeDraw(moving: boolean): void {
    this.timeFrame(moving);
    if (!moving) {
      this.movingCost.stop();
      const ms = this.cost.ms;
      if (ms !== null) this.motion.still(ms);
    }
    const rung = this.motion.rung;
    this.motionFrame = rung.ao && rung.scale === 1 && rung.antialias ? null : rung;
    const shown =
      this.layer.standInMesh &&
      this.layer.choose({
        cssPixel: this.cssPixelNear(this.bounds),
        pixelRatio: this.renderer.getPixelRatio(),
        forced: this.forced,
        moving,
        slow: this.movingStandIn(),
      });
    if (!shown) {
      this.choice = null;
      this.errorPx = null;
      return;
    }
    const { choice } = shown;
    this.choice = choice;
    this.errorPx = shown.errorPx;
    const full = choice.mesh === 'full';
    if (full && this.cost.wantsFrame()) this.invalidate();
    const cut = moving ? this.motionFrame : null;
    const last = this.last;
    this.last = { mesh: choice.mesh, cut };
    // A still frame is cold only after the other mesh: counted at half after cut-down moving frames too, the full mesh
    // would come out cheaper than it is.
    this.startTiming(
      full,
      moving,
      this.framesDrawn >= WAKE_FRAMES && last?.mesh === choice.mesh && (!moving || last.cut === cut)
    );
  }

  /** Whether moving frames draw the stand-in: as set, or where the full mesh is too slow for them. */
  private movingStandIn(): boolean {
    const { mesh, standInMs } = this.motionOptions;
    return mesh === 'auto'
      ? this.cost.slow(standInMs) || this.movingCost.slow
      : mesh === 'stand-in';
  }

  /** The time since the last moving frame, while the view keeps moving, and every so often the frame rate from them. */
  private timeFrame(moving: boolean): void {
    const now = performance.now();
    const since = now - this.drawnAt;
    this.drawnAt = now;
    if (!moving) return;
    if (this.framesDrawn === 0 || !this.drawnMoving) {
      this.intervals = [];
      this.fpsAt = now;
      return;
    }
    this.intervals.push(since);
    if (this.intervals.length > INTERVALS) this.intervals.shift();
    if (now - this.fpsAt < FPS_EVERY_MS) return;
    this.movingFps = Math.round(1000 / median(this.intervals));
    this.fpsAt = now;
  }

  /** A moving frame is measured once the GPU has woken up, and drawing what it drew the frame before: `warm`. */
  private startTiming(fullDrawn: boolean, moving: boolean, warm: boolean): void {
    if (!this.timer || this.timer.busy || (moving && !warm)) return;
    const full = fullDrawn && (!moving || this.motionFrame === null) && this.cost.measure();
    if (!full && !moving) return;
    this.timed = { full, cold: !warm, moving, fullMoving: moving && fullDrawn };
    this.timer.begin();
    this.timing = true;
  }

  private measured = (ms: number): void => {
    if (this.timed.full) this.cost.add(ms, this.timed.cold);
    if (this.timed.moving) this.motion.add(ms);
    if (this.timed.fullMoving) this.movingCost.add(ms, this.motionOptions.standInMs);
    this.tellStatus();
  };

  protected override afterDraw(moving: boolean): void {
    if (this.timing) {
      this.timing = false;
      this.timer?.end();
    }
    const moved = moving ? this.drawnCut : null;
    if (moved && this.choice) this.lastMoving = { mesh: this.choice.mesh, ...moved };
    this.tellStatus();
  }

  private makeTimer(): void {
    this.timer?.dispose();
    const gl = this.renderer.getContext();
    this.timer =
      typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext
        ? new GpuTimer(gl, this.measured)
        : null;
  }

  // ---------------------------------------------------------------------------
  // View options

  protected override frameChanged(): void {
    this.cost.reset();
    this.motion.reset();
    this.last = null;
    this.tellStatus();
  }

  /** How frames drawn while the view moves are cut down: from the top again, by what they cost, where left to it. */
  setMotion(options: MotionOptions): void {
    // Made again for the next cut frame, if any.
    this.dropMovingPipeline();
    this.motionOptions = options;
    this.motion.configure(options);
    this.invalidate();
    this.tellStatus();
  }

  /** Draw this mesh whatever its error, or choose by it again with 'auto'. */
  setForcedMesh(mesh: ForcedMesh): void {
    this.forced = mesh;
    this.invalidate();
  }

  showChunkBoxes(on: boolean): void {
    this.layer.showBoxes(on);
  }

  // ---------------------------------------------------------------------------
  // Listeners

  /** The context was restored without the full mesh, which must be built again. */
  onRebuildNeeded(listener: () => void): () => void {
    this.rebuildListeners.add(listener);
    return () => this.rebuildListeners.delete(listener);
  }

  /** The GPU took the context, with all that was drawn (true), or gave it back (false). */
  onContextChange(listener: (lost: boolean) => void): () => void {
    this.contextListeners.add(listener);
    return () => this.contextListeners.delete(listener);
  }

  /** What is on show and why, now and whenever it changes. */
  onStatus(listener: (status: ViewStatus) => void): () => void {
    this.statusListeners.add(listener);
    listener(this.status());
    return () => this.statusListeners.delete(listener);
  }

  private status(): ViewStatus {
    return {
      shown: this.choice?.mesh ?? null,
      reason: this.choice?.reason ?? null,
      errorPx: this.errorPx === null ? null : Math.round(this.errorPx * 100) / 100,
      frameMs: this.cost.ms,
      slow: this.cost.slow(this.motionOptions.standInMs),
      slowMoving: this.movingCost.slow,
      movingMs: this.motion.ms,
      moving: this.lastMoving,
      movingFps: this.movingFps,
      movingPixels: this.movingPixels(),
      timer: this.timer?.kind ?? null,
      upload: this.layer.upload,
      gpuBytes: this.layer.bytes,
      pixels: this.renderer.domElement.width * this.renderer.domElement.height,
    };
  }

  private tellStatus(): void {
    if (this.statusListeners.size === 0) return;
    const status = this.status();
    if (isEqual(status, this.heard)) return;
    this.heard = status;
    for (const listener of this.statusListeners) listener(status);
  }
}

/** Every so many of the stand-in's vertices, in µm. */
function samplePoints(standIn: StandIn): Float32Array {
  const stride = Math.max(1, Math.ceil(standIn.vertices / SAMPLE_POINTS));
  const out = new Float32Array(3 * Math.ceil(standIn.vertices / stride));
  const { origin, step } = standIn.grid;
  let n = 0;
  let at = 0;
  for (const chunk of standIn.chunks) {
    const p = chunk.positions;
    for (let v = 0; v < p.length; v += 4) {
      if (n++ % stride !== 0) continue;
      for (let k = 0; k < 3; k++) out[at + k] = origin[k] + step * (chunk.origin[k] + p[v + k]);
      at += 3;
    }
  }
  return out;
}
