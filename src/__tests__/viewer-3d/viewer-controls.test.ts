// @vitest-environment jsdom
import { ACESFilmicToneMapping, NoToneMapping, Vector3 } from 'three';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { orientationFrom } from '@/features/viewer-3d/engine/gizmo';
import { MORPHOLOGY_SURFACE } from '@/features/viewer-3d/engine/looks';
import { SceneViewer } from '@/features/viewer-3d/engine/scene-viewer';

import type * as THREE from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const { FakeRenderer } = vi.hoisted(() => {
  /** Draws nothing; the tests run its animation loop a frame at a time. */
  class FakeRenderer {
    domElement = Object.assign(document.createElement('canvas'), {
      setPointerCapture() {},
      releasePointerCapture() {},
    });
    toneMapping = -1;
    toneMappingExposure = 1;
    loop: (() => void) | null = null;

    constructor() {
      Object.defineProperties(this.domElement, {
        clientWidth: { value: 400 },
        clientHeight: { value: 400 },
      });
    }

    setAnimationLoop(loop: (() => void) | null): void {
      this.loop = loop;
    }

    getPixelRatio(): number {
      return 1;
    }

    setPixelRatio(): void {}
    setClearColor(): void {}
    setSize(): void {}
    render(): void {}
    dispose(): void {}
    forceContextLoss(): void {}
  }
  return { FakeRenderer };
});

vi.mock('three', async (importOriginal) => ({
  ...(await importOriginal<typeof import('three')>()),
  WebGLRenderer: FakeRenderer,
}));

let viewer: SceneViewer;
let renderer: InstanceType<typeof FakeRenderer>;
let controls: OrbitControls;
let camera: THREE.Camera;
let now = 0;

/** Run the animation loop, 60 frames a second, until it stops or for `max` frames. */
function run(max = 2000): void {
  for (let i = 0; i < max && renderer.loop; i++) {
    now += 16;
    renderer.loop();
  }
}

const facing = () => camera.position.clone().sub(controls.target).normalize();

function pointer(type: string): void {
  renderer.domElement.dispatchEvent(
    new PointerEvent(type, { pointerId: 1, pointerType: 'mouse', button: 0, bubbles: true })
  );
}

beforeAll(() => {
  // The matcaps are drawn on a 2D canvas, which jsdom lacks; a stub is enough to build them.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    createRadialGradient: () => ({ addColorStop() {} }),
    fillRect() {},
  } as unknown as CanvasRenderingContext2D);
  vi.spyOn(performance, 'now').mockImplementation(() => now);
});

afterAll(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

beforeEach(() => {
  // In the page: OrbitControls follows a drag's pointer on the document.
  viewer = new SceneViewer(document.body.appendChild(document.createElement('div')), {
    surface: MORPHOLOGY_SURFACE,
  });
  const internals = viewer as unknown as {
    renderer: InstanceType<typeof FakeRenderer>;
    controls: OrbitControls;
    camera: THREE.Camera;
  };
  ({ renderer, controls, camera } = internals);
  run();
});

afterEach(() => {
  viewer.dispose();
  document.body.replaceChildren();
});

describe('viewer controls', () => {
  it('spins again once a pointer held still is let go', () => {
    viewer.setSpin(true);
    run(50);
    expect(renderer.loop).not.toBeNull();
    pointer('pointerdown');
    // The spin waits for the pointer; once its easing is out, nothing moves and the loop stops.
    run();
    expect(renderer.loop).toBeNull();
    const held = camera.position.clone();
    pointer('pointerup');
    run(30);
    expect(camera.position.distanceTo(held)).toBeGreaterThan(1);
  });

  it('holds the spin while a press is kept from the controls, as a dragged electrode keeps it', () => {
    const container = renderer.domElement.parentElement as HTMLElement;
    viewer.setSpin(true);
    run(50);
    container.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 2, button: 0 }));
    run();
    expect(renderer.loop).toBeNull();
    const held = camera.position.clone();
    container.dispatchEvent(new PointerEvent('pointerup', { pointerId: 2, button: 0 }));
    run(30);
    expect(camera.position.distanceTo(held)).toBeGreaterThan(1);
  });

  it('spins no view that may not be turned, as a flat chart', () => {
    const position = camera.position.clone();
    controls.enableRotate = false;
    viewer.setSpin(true);
    run();
    expect(renderer.loop).toBeNull();
    expect(camera.position.distanceTo(position)).toBe(0);
  });

  it('ends a turn to an axis on the axis while the view spins, and spins on from there', () => {
    const turning = viewer as unknown as { flight: unknown };
    viewer.setSpin(true);
    run(5);
    viewer.viewAlong(0, 1);
    for (let i = 0; i < 100 && turning.flight !== null; i++) run(1);
    expect(facing().x).toBeCloseTo(1, 6);
    run(30);
    expect(facing().x).toBeLessThan(1 - 1e-4);
  });

  it('resets to the fitted, upright view while a drag and a pan are still easing out', () => {
    viewer.resetView();
    run();
    const position = camera.position.clone(),
      quaternion = camera.quaternion.clone();
    controls.rotateLeft(0.4);
    controls.rotateUp(0.3);
    controls.pan(30, 10);
    run(3);
    viewer.resetView();
    run();
    expect(camera.position.distanceTo(position)).toBeLessThan(1e-6);
    expect(camera.quaternion.angleTo(quaternion)).toBeLessThan(1e-6);
    expect(controls.target.length()).toBeLessThan(1e-9);
    expect(camera.up.y).toBeCloseTo(1, 9);
  });

  it('turns to view from an axis clicked on the gizmo, telling it every frame, and stays there', () => {
    const heard: THREE.Quaternion[] = [];
    viewer.onViewChange((orientation) => heard.push(orientation.clone()));
    expect(heard).toHaveLength(1);
    const distance = camera.position.distanceTo(controls.target);
    viewer.viewAlong(0, 1);
    run();
    expect(renderer.loop).toBeNull();
    expect(facing().x).toBeCloseTo(1, 6);
    expect(camera.up.y).toBeCloseTo(1, 6);
    expect(camera.position.distanceTo(controls.target)).toBeCloseTo(distance, 6);
    // One for each frame of the 0.3 s turn, the last where the camera stopped.
    expect(heard.length).toBeGreaterThan(15);
    expect(heard.at(-1)?.angleTo(camera.quaternion)).toBeLessThan(1e-9);
  });

  it('tone-maps every look but Cajal, whose paper is the background, the composer included', () => {
    expect(renderer.toneMapping).toBe(ACESFilmicToneMapping);
    viewer.setLook('cajal');
    expect(renderer.toneMapping).toBe(NoToneMapping);
    viewer.setLook('studio');
    expect(renderer.toneMapping).toBe(ACESFilmicToneMapping);
  });

  it('hides the Toon outline in the wireframe, where it would stand solid behind the wires', () => {
    const { outlines } = viewer as unknown as { outlines: THREE.Group };
    viewer.setLook('toon');
    expect(outlines.visible).toBe(true);
    viewer.setWireframe(true);
    expect(outlines.visible).toBe(false);
    viewer.setWireframe(false);
    expect(outlines.visible).toBe(true);
  });

  it('lets a drag take over from a turn to an axis', () => {
    viewer.viewAlong(0, 1);
    run(5);
    pointer('pointerdown');
    pointer('pointerup');
    run();
    expect(facing().x).toBeLessThan(0.9);
  });
});

function wheel(init: WheelEventInit = {}): WheelEvent {
  const event = new WheelEvent('wheel', { deltaY: -100, bubbles: true, cancelable: true, ...init });
  renderer.domElement.dispatchEvent(event);
  return event;
}

const distance = () => camera.position.distanceTo(controls.target);

function setPerspective(): void {
  viewer.setProjection('perspective');
  ({ camera } = viewer as unknown as { camera: THREE.Camera });
  run();
}

describe('camera flight', () => {
  const to = {
    orientation: orientationFrom(new Vector3(1, 0, 0), new Vector3(0, 1, 0)),
    target: new Vector3(10, 20, 30),
    distance: 40,
  };
  const flying = () => (viewer as unknown as { flight: unknown }).flight !== null;
  /** The distance a perspective camera would be at for the view, whichever camera draws it. */
  const reach = () => (viewer as unknown as { pose(): { distance: number } }).pose().distance;

  function expectArrived(): void {
    expect(camera.quaternion.angleTo(to.orientation)).toBeLessThan(1e-6);
    expect(controls.target.distanceTo(to.target)).toBeLessThan(1e-6);
    expect(reach()).toBeCloseTo(to.distance, 6);
    expect(facing().x).toBeCloseTo(1, 6);
  }

  beforeEach(() => {
    viewer.resetView();
    run();
  });

  it('is part-way in every part of the pose mid-flight, then lands on it and stays', () => {
    const from = { orientation: camera.quaternion.clone(), distance: reach() };
    const scale = viewer.currentPixelScale ?? 0;
    viewer.flyTo(to);
    run(15);
    expect(flying()).toBe(true);
    const turned = camera.quaternion.angleTo(from.orientation);
    expect(turned).toBeGreaterThan(0.1);
    expect(turned).toBeLessThan(from.orientation.angleTo(to.orientation) - 0.1);
    expect(controls.target.length()).toBeGreaterThan(1);
    expect(controls.target.distanceTo(to.target)).toBeGreaterThan(1);
    expect(reach()).toBeLessThan(from.distance - 1);
    expect(reach()).toBeGreaterThan(to.distance + 1);
    run();
    expect(renderer.loop).toBeNull();
    expect(flying()).toBe(false);
    expectArrived();
    expect(viewer.currentPixelScale).toBeCloseTo((scale * to.distance) / from.distance, 6);
  });

  it('flies the perspective camera to the distance itself', () => {
    setPerspective();
    viewer.flyTo(to);
    run();
    expectArrived();
    expect(distance()).toBeCloseTo(to.distance, 6);
  });

  it('keeps what a flight leaves out', () => {
    const orientation = camera.quaternion.clone(),
      far = reach();
    viewer.flyTo({ target: to.target });
    run();
    expect(controls.target.distanceTo(to.target)).toBeLessThan(1e-6);
    expect(camera.quaternion.angleTo(orientation)).toBeLessThan(1e-6);
    expect(reach()).toBeCloseTo(far, 6);
  });

  it('holds the spin while it flies, and spins on from where it lands', () => {
    viewer.setSpin(true);
    viewer.flyTo(to);
    for (let i = 0; i < 100 && flying(); i++) run(1);
    expectArrived();
    run(30);
    expect(facing().x).toBeLessThan(1 - 1e-4);
  });

  it.each([
    [
      'a drag',
      () => {
        pointer('pointerdown');
        pointer('pointerup');
      },
    ],
    ['a wheel that zooms', () => wheel({ ctrlKey: true })],
  ])('stops where it is at %s', (_name, gesture) => {
    viewer.flyTo(to);
    run(15);
    const target = controls.target.clone();
    gesture();
    expect(flying()).toBe(false);
    run();
    expect(renderer.loop).toBeNull();
    expect(controls.target.distanceTo(target)).toBeLessThan(1e-6);
    expect(controls.target.distanceTo(to.target)).toBeGreaterThan(1);
  });

  it('flies on past a plain wheel that scrolls the page', () => {
    viewer.flyTo(to);
    run(15);
    expect(wheel().defaultPrevented).toBe(false);
    run();
    expectArrived();
  });

  it('gives way to a turn to an axis and to a reset', () => {
    viewer.flyTo(to);
    run(15);
    const target = controls.target.clone();
    viewer.viewAlong(2, 1);
    run();
    expect(controls.target.distanceTo(target)).toBeLessThan(1e-6);
    expect(facing().z).toBeCloseTo(1, 6);
    viewer.flyTo(to);
    run(15);
    viewer.resetView();
    run();
    expect(flying()).toBe(false);
    expect(controls.target.length()).toBeLessThan(1e-9);
  });

  it('turns to an axis clicked on the gizmo as before: in 0.3 s, at the same distance', () => {
    const heard: THREE.Quaternion[] = [];
    viewer.onViewChange((orientation) => heard.push(orientation.clone()));
    const d = distance();
    viewer.viewAlong(0, 1);
    run(5);
    expect(facing().x).toBeGreaterThan(0);
    expect(facing().x).toBeLessThan(0.9);
    run(15);
    expect(flying()).toBe(false);
    expect(facing().x).toBeCloseTo(1, 6);
    expect(distance()).toBeCloseTo(d, 6);
    expect(heard.length).toBeGreaterThan(15);
  });

  it('leaves the orthographic zoom exactly as it was on a turn to an axis', () => {
    viewer.setProjection('orthographic');
    const changed = [0.37, 1.7, 2.9, 5.3, 0.123, 7.77].filter((zoom) => {
      viewer.setZoom(zoom);
      viewer.viewAlong(0, 1);
      run();
      viewer.viewAlong(1, 1);
      run();
      return viewer.zoom !== zoom;
    });
    expect(facing().y).toBeCloseTo(1, 6);
    expect(changed).toEqual([]);
  });

  it('says once it has landed, and not where something took over', () => {
    const landed = vi.fn();
    viewer.flyTo(to, landed);
    run(15);
    expect(landed).not.toHaveBeenCalled();
    run();
    expect(landed).toHaveBeenCalledOnce();
    const cut = vi.fn();
    viewer.flyTo({ target: new Vector3() }, cut);
    run(15);
    viewer.viewAlong(1, 1);
    run();
    expect(cut).not.toHaveBeenCalled();
  });
});
