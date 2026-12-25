import * as THREE from 'three';
import { describe, expect, it } from 'vitest';

import { fitAround, freeShare } from '@/features/brain-atlas-viewer/engine/fit-around';

const TALL = 0.4;

function seen(points: Float32Array, orientation: THREE.Quaternion, wide: number) {
  const { target, distance } = fitAround(points, orientation, wide, TALL);
  const back = orientation.clone().invert();
  const shares: { x: number; y: number }[] = [];
  for (let i = 0; i < points.length; i += 3) {
    const at = new THREE.Vector3().fromArray(points, i).sub(target).applyQuaternion(back);
    shares.push({ x: at.x / (distance - at.z) / wide, y: at.y / (distance - at.z) / TALL });
  }
  const of = (axis: 'x' | 'y') => shares.map((share) => share[axis]);
  return {
    left: Math.min(...of('x')),
    right: Math.max(...of('x')),
    down: Math.min(...of('y')),
    up: Math.max(...of('y')),
  };
}

const long = new Float32Array([-3, 0, 0, 1, 0, 0, 0, 0.2, 0, 0, -0.1, 0.5]);
const turned = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.4, 0.9, 0));

describe('freeShare', () => {
  it('leaves room for the controls on both ends', () => {
    expect(freeShare(800, 0, 80)).toBeCloseTo(0.8);
  });

  it('counts only the side that no panel covers', () => {
    expect(freeShare(800, 0.5, 40)).toBeCloseTo(0.4);
  });

  it('keeps the brain readable in a very small view', () => {
    expect(freeShare(100, 0, 80)).toBeCloseTo(0.6);
  });
});

describe('fitAround', () => {
  it.each([
    ['a wide view', 0.8],
    ['a narrow view', 0.2],
  ])('fills the tighter side of %s and centres the brain', (_name, wide) => {
    const { left, right, down, up } = seen(long, turned, wide);
    expect(Math.max(right, up)).toBeCloseTo(1);
    expect(Math.min(left, down)).toBeCloseTo(-1);
    for (const edge of [left, right, down, up]) expect(Math.abs(edge)).toBeLessThan(1.001);
  });
});
