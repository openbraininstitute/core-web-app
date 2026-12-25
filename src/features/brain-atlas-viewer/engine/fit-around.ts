import * as THREE from 'three';

import type { TCameraPose } from '@/features/viewer-3d/engine/rotation';

const LEAST_SHARE = 0.6;

/** The share of a view's side that is free of what covers it and of the controls on both ends. */
export function freeShare(side: number, covered: number, margin: number): number {
  const open = 1 - covered;
  return Math.max(open - (2 * margin) / side, open * LEAST_SHARE);
}

export function fitAround(
  points: Float32Array,
  orientation: THREE.Quaternion,
  wide: number,
  tall: number
): Pick<TCameraPose, 'target' | 'distance'> {
  const turn = orientation.clone().invert();
  const at = new THREE.Vector3();
  const reach = { left: -Infinity, right: -Infinity, down: -Infinity, up: -Infinity };
  for (let i = 0; i < points.length; i += 3) {
    at.fromArray(points, i).applyQuaternion(turn);
    reach.left = Math.max(reach.left, at.z - at.x / wide);
    reach.right = Math.max(reach.right, at.z + at.x / wide);
    reach.down = Math.max(reach.down, at.z - at.y / tall);
    reach.up = Math.max(reach.up, at.z + at.y / tall);
  }
  const { left, right, down, up } = reach;
  const target = new THREE.Vector3((wide * (right - left)) / 2, (tall * (up - down)) / 2, 0);
  return {
    target: target.applyQuaternion(orientation),
    distance: Math.max(left + right, down + up) / 2,
  };
}
