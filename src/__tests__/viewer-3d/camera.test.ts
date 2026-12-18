// @vitest-environment node
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';

import {
  distanceFor,
  fitHalfHeight,
  fogRange,
  halfHeightAt,
  orthoClip,
  orthoPixelScale,
  poseBetween,
} from '@/features/viewer-3d/engine/camera';

describe('a pose between two', () => {
  const from = {
    target: new THREE.Vector3(0, 0, 0),
    quaternion: new THREE.Quaternion(),
    distance: 100,
    half: 50,
    zoom: 1,
  };
  const to = {
    target: new THREE.Vector3(924, 197, -744),
    quaternion: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2),
    distance: 400,
    half: 200,
    zoom: 4,
  };

  it('is either end at 0 and 1', () => {
    for (const [t, end] of [
      [0, from],
      [1, to],
    ] as const) {
      const pose = poseBetween(from, to, t);
      expect(pose.target.distanceTo(end.target)).toBeLessThan(1e-9);
      expect(pose.quaternion.angleTo(end.quaternion)).toBeLessThan(1e-6);
      expect([pose.distance, pose.half, pose.zoom]).toEqual([end.distance, end.half, end.zoom]);
    }
  });

  it('halfway, moves the target half the way, turns half the angle, and grows by the same ratio either side', () => {
    const pose = poseBetween(from, to, 0.5);
    expect(pose.target.toArray()).toEqual([462, 98.5, -372]);
    expect(pose.quaternion.angleTo(from.quaternion)).toBeCloseTo(Math.PI / 4, 9);
    expect(pose.distance).toBeCloseTo(200, 9);
    expect(pose.half).toBeCloseTo(100, 9);
    expect(pose.zoom).toBeCloseTo(2, 9);
  });

  it('leaves either end as it was', () => {
    poseBetween(from, to, 0.5);
    expect(from.target.toArray()).toEqual([0, 0, 0]);
    expect(from.quaternion.angleTo(new THREE.Quaternion())).toBe(0);
  });
});

describe('projection switch', () => {
  it('keeps how large the cell is at the target, there and back', () => {
    for (const d of [0.5, 40, 1200]) {
      const half = halfHeightAt(d, 45);
      expect(half).toBeCloseTo(d * Math.tan(Math.PI / 8), 9);
      expect(distanceFor(half, 45)).toBeCloseTo(d, 9);
    }
  });

  it('frames the side that reaches farthest on screen, over the width or the height', () => {
    // A cell 200 µm tall and 100 µm wide in a square view: the height decides.
    expect(fitHalfHeight([0, 100, 0, 50, -20, 30], 1, 0.5)).toBe(200);
    // In a view twice as wide as high a 300 µm reach sideways fits in a half-height of 150.
    expect(fitHalfHeight([300, 10, 0], 2, 1)).toBe(150);
    // Depth does not matter to an orthographic view.
    expect(fitHalfHeight([0, 10, 5000], 1, 1)).toBe(10);
    expect(fitHalfHeight([], 1, 1)).toBe(0);
  });
});

describe('orthographic view', () => {
  it('measures microns per CSS pixel through the zoom', () => {
    expect(orthoPixelScale(150, -150, 1, 300)).toBe(1);
    expect(orthoPixelScale(150, -150, 4, 300)).toBe(0.25);
  });

  it('clips around the scene from anywhere, the near plane behind the camera if need be', () => {
    expect(orthoClip(1000, 100)).toEqual({ near: 895, far: 1105 });
    const inside = orthoClip(10, 100);
    expect(inside.near).toBeLessThan(0);
    expect(inside.far).toBeCloseTo(115, 9);
  });

  it('keeps the depth cue where perspective has it, and follows the zoom where the distance does not', () => {
    const perspective = fogRange(100, 100);
    expect(perspective.near).toBeCloseTo(55, 9);
    expect(perspective.far).toBeCloseTo(190, 9);
    // Zoomed in fourfold from 100 µm out: the fog closes around the target.
    const zoomed = fogRange(100, 25);
    expect(zoomed.near).toBeCloseTo(88.75, 9);
    expect(zoomed.far).toBeCloseTo(122.5, 9);
  });
});
