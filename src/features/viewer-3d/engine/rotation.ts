import * as THREE from 'three';

import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/** OrbitControls' own fields used here, optional so that a three renaming them falls back to its plain turntable. */
interface Internals {
  _quat?: THREE.Quaternion;
  _quatInverse?: THREE.Quaternion;
  _sphericalDelta?: THREE.Spherical;
  _panOffset?: THREE.Vector3;
}

const Y = new THREE.Vector3(0, 1, 0);

/** Keep OrbitControls' turntable, whose axis it reads from `camera.up` only once, on the screen's vertical. */
export function followScreenUp(controls: OrbitControls): void {
  const { _quat, _quatInverse } = controls as unknown as Internals;
  if (!_quat || !_quatInverse) return;
  const camera = controls.object;
  camera.up.copy(Y).applyQuaternion(camera.quaternion);
  _quat.setFromUnitVectors(camera.up, Y);
  _quatInverse.copy(_quat).invert();
}

/** What OrbitControls' easing has yet to apply: the turn, rad, and the pan, in world units. Null where three renamed them. */
export function glideLeft(controls: OrbitControls): { angle: number; pan: number } | null {
  const { _sphericalDelta, _panOffset } = controls as unknown as Internals;
  if (!_sphericalDelta || !_panOffset) return null;
  return {
    angle: Math.hypot(_sphericalDelta.theta, _sphericalDelta.phi),
    pan: _panOffset.length(),
  };
}

/** Drop what is left of OrbitControls' easing, so that a view set now stays put. */
export function stopGlide(controls: OrbitControls): void {
  const { _sphericalDelta, _panOffset } = controls as unknown as Internals;
  _sphericalDelta?.set(0, 0, 0);
  _panOffset?.set(0, 0, 0);
}

/** Where a camera looks from: its orientation, the point it orbits, and how far a perspective camera is from it. */
export type TCameraPose = {
  orientation: THREE.Quaternion;
  target: THREE.Vector3;
  distance: number;
};

/** The pose `t` of the way along an eased flight between two; the distance changes by equal ratios. */
export function poseBetween(from: TCameraPose, to: TCameraPose, t: number, lift = 0): TCameraPose {
  const s = THREE.MathUtils.smoothstep(t, 0, 1);
  return {
    orientation: new THREE.Quaternion().slerpQuaternions(from.orientation, to.orientation, s),
    target: new THREE.Vector3().lerpVectors(from.target, to.target, s),
    distance:
      from.distance * (to.distance / from.distance) ** s * Math.exp(lift * Math.sin(Math.PI * s)),
  };
}

/** Put the camera at `orientation`, `distance` from `target`, which it then orbits. */
export function placeCamera(
  controls: OrbitControls,
  orientation: THREE.Quaternion,
  target: THREE.Vector3,
  distance: number
): void {
  const camera = controls.object;
  controls.target.copy(target);
  camera.quaternion.copy(orientation);
  camera.position.set(0, 0, distance).applyQuaternion(orientation).add(target);
  followScreenUp(controls);
}
