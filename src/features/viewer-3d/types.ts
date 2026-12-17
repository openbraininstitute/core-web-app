import type * as THREE from 'three';

/**
 * Where the camera stands: the point it orbits, its turn, how far it stands from that point, and the orthographic
 * view's half height at zoom 1 and its zoom.
 */
export type TCameraPose = {
  target: THREE.Vector3;
  quaternion: THREE.Quaternion;
  distance: number;
  half: number;
  zoom: number;
};
