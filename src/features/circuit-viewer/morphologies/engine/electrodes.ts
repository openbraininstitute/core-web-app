/**
 * Draws electrode contacts as the somas view draws them: each is a flat disc in the colour the host gives its array,
 * in front of the cells even where they are nearer the eye. A contact is as wide as its radius in µm, but never under
 * a pixel or two across, so a probe stays visible from afar. A ring in the theme's foreground colour goes round each
 * contact, so that it stands out on cells of its own colour. A contact may have a band of a second colour round its
 * ring, so that the disc can say one thing and the band another.
 *
 * A contact may be drawn among the cells instead, in two passes whose depth tests are each other's opposite: solid and
 * ringed with a halo where nothing is nearer the eye, faint where something is, and fainter the further it is across
 * its array.
 * Over morphologies that says little, as most contacts have a branch in front of them. There it is drawn over the
 * cells with a halo to stand out on them, and its depth shows in its size and opacity across the array.
 */

import chroma from 'chroma-js';
import * as THREE from 'three';

import { followViewport, type ImpostorUniforms, PIXEL_UM } from './impostors';

import type { Vec3 } from '../types';

/** How much larger and how much nearer white the highlighted array is drawn, as in the somas view. */
const HIGHLIGHT_SCALE = 1.55;
const HIGHLIGHT_LIGHTEN = 0.55;
/** The colour of a contact whose host colour cannot be read. The host's styling passes such a colour on unchanged. */
const UNREADABLE = '#808080';
/** The ring's width, in CSS pixels, outside the disc. */
export const RING_PX = 1;
/** The width, in CSS pixels, of a contact's band, outside its ring. */
export const BAND_PX = 2.5;
/** The halo's width, in CSS pixels, outside the ring and the band. */
export const HALO_PX = 1.5;
/** The least radius, in CSS pixels, of a contact with a halo, whose colour must show inside it however far the zoom. */
export const HALOED_LEAST_PX = 3;
/** How opaque a hidden contact is on the near side of its array, and on the far side. */
export const HIDDEN_OPACITIES = [0.6, 0.2] as const;
/** How opaque a contact over morphologies is on the near side of its array and on the far side, and how large. */
export const OVER_OPACITIES = [1, 0.45] as const;
export const OVER_SIZES = [1.25, 0.8] as const;
/** The share of the depth range that contacts over the cells are squeezed into, in front of all else. */
export const FRONT_DEPTH = 0.001;
const LEAST_FADE_REACH_UM = 1;

/**
 * How a location marker is shaded as a sphere, in the Studio look's own lights (`looks.ts`), so that a marker is lit
 * as the morphology it sits on: each light's direction in view space (x right, y up, z towards the eye), colour and
 * share; the ambient light and how much brighter the sky side is than the ground side (the hemisphere light); the
 * specular's strength and sharpness; and how much an emphasised marker is brightened and rimmed. The marker keeps its
 * own colour as given, in sRGB, without the tone mapping the cells go through, so that it matches its legend swatch.
 */
export const SPHERE_KEY = { dir: [-0.55, 0.8, 1.9], color: [1, 0.94, 0.86], share: 0.62 } as const;
export const SPHERE_FILL = { dir: [0.9, 0.15, 1.5], color: [0.85, 0.9, 1], share: 0.22 } as const;
export const SPHERE_RIM = { dir: [0.35, 0.7, 0], color: [1, 1, 1], share: 0.3 } as const;
export const SPHERE_AMBIENT = 0.3;
export const SPHERE_SKY = 0.1;
export const SPHERE_SPECULAR = 0.35;
export const SPHERE_SHININESS = 28;
export const SPHERE_EMPHASIS_GLOW = 0.3;
export const SPHERE_EMPHASIS_RIM = 0.65;
/** A look scale above this marks an emphasised marker, drawn with the rim and glow. */
export const SPHERE_EMPHASIS_FROM = 1.05;
/**
 * A marker on a dendrite or axon is drawn at least this many times as wide as the section there, so that it bulges
 * out of it like a bead. On the soma it is not widened.
 */
export const BEAD_BULGE = 1.15;
/**
 * The marker radius, in µm, from which the bead bulge and the least on-screen radius apply in full (the default
 * radius). Below it both shrink in proportion, so a marker sized down to a speck is drawn as one.
 */
export const MARKER_FULL_RADIUS = 2;
/** The least radius a marker is drawn with at `MARKER_FULL_RADIUS` and above, and the floor below it, in CSS pixels. */
export const MARKER_MIN_PX = 2;
export const MARKER_FLOOR_PX = 1.5;
/**
 * The bulge factor and the least on-screen radius (CSS px) of a marker of `radius` µm: `BEAD_BULGE` and
 * `MARKER_MIN_PX` from `MARKER_FULL_RADIUS` up, in proportion below, with the least radius never under
 * `MARKER_FLOOR_PX`.
 */
export function markerLimits(radius: number): { bulge: number; minPx: number } {
  const t = Math.min(Math.max(radius / MARKER_FULL_RADIUS, 0), 1);
  return { bulge: BEAD_BULGE * t, minPx: Math.max(MARKER_FLOOR_PX, MARKER_MIN_PX * t) };
}
/** The width, in device pixels, of the marker's antialiased edge: the sphere's own edge is at its middle. */
export const SPHERE_EDGE_PX = 1;

export interface ElectrodeUniforms {
  /** A contact's radius, in µm. */
  uRadius: { value: number };
  /** The least radius a contact is drawn with, in device pixels. */
  uMinRadius: { value: number };
  /** A location marker's bulge factor over its section's radius; `BEAD_BULGE` where absent (see `markerLimits`). */
  uBulge?: { value: number };
  /** The ring's colour, in sRGB. */
  uRingColour: { value: THREE.Vector3 };
  /**
   * The fraction of the full resolution the frame is drawn at. The least radius and the ring are in device pixels of
   * the full resolution, so a frame drawn at less still draws them as wide on screen.
   */
  uScale: { value: number };
  /** Where opacity and size fall with depth, if they do: xyz the array's middle, w how far from it, in µm, the fade runs. */
  uFade: { value: THREE.Vector4 };
  /** The halo's width, in device pixels of the full resolution; 0 for none. */
  uHalo: { value: number };
  /** The halo's colour, in sRGB. */
  uHaloColour: { value: THREE.Vector3 };
}

/** The least radius in device pixels for contacts `radius` µm wide, counted the way the somas view counts it. */
export function minRadius(radius: number): number {
  return Math.max(2, Math.round(0.32 * radius)) / 2;
}

/**
 * How far from its centre the vertex shader draws a contact `radius` µm wide, ring and band included: in CSS pixels,
 * where one CSS pixel spans `um` µm, on a screen of `pixelRatio`.
 */
export function drawnRadius(
  radius: number,
  lit: boolean,
  um: number,
  pixelRatio: number,
  banded = false
): number {
  const disc = (radius * (lit ? HIGHLIGHT_SCALE : 1)) / um;
  return Math.max(disc, minRadius(radius) / pixelRatio) + RING_PX + (banded ? BAND_PX : 0);
}

const VERTEX = /* glsl */ `
uniform vec4 uViewport;
uniform float uRadius;
uniform float uMinRadius;
uniform float uRing;
uniform float uBand;
uniform float uLift;
uniform float uScale;
uniform vec4 uFade;
uniform float uHalo;
uniform vec2 uOpacities;
uniform vec2 uSizes;
uniform float uFront;
in vec3 aContact;
in vec4 aLook;
in vec4 aBand;
out vec3 vColour;
out vec3 vBand;
out vec2 vCorner;
out float vInner;
out float vRingEnd;
out float vBandEnd;
out float vOpacity;
${PIXEL_UM}
void main() {
	vec3 c = ( modelViewMatrix * vec4( aContact, 1.0 ) ).xyz;
	float um = pixelUm( c.z ) * uScale;
	float away = clamp( 0.5 + ( ( modelViewMatrix * vec4( uFade.xyz, 1.0 ) ).z - c.z ) / ( 2.0 * uFade.w ), 0.0, 1.0 );
	float r = max( uRadius * aLook.a, uMinRadius * um ) * mix( uSizes.x, uSizes.y, away );
	float band = uBand * aBand.a;
	float outer = r + ( uRing + band + uHalo ) * um;
	vInner = r / outer;
	vRingEnd = ( r + uRing * um ) / outer;
	vBandEnd = ( r + ( uRing + band ) * um ) / outer;
	vColour = aLook.rgb;
	vBand = aBand.rgb;
	vCorner = position.xy;
	vOpacity = mix( uOpacities.x, uOpacities.y, away );
	gl_Position = projectionMatrix * vec4( c.xy + position.xy * outer, c.z + uLift * r, 1.0 );
	gl_Position.z = mix( gl_Position.z, ${FRONT_DEPTH.toFixed(4)} * gl_Position.z - ${(1 - FRONT_DEPTH).toFixed(4)} * gl_Position.w, uFront );
}
`;

// The colours as they came, in sRGB: no tone mapping and no conversion.
const FRAGMENT = /* glsl */ `
uniform vec3 uRingColour;
uniform vec3 uHaloColour;
in vec3 vColour;
in vec3 vBand;
in vec2 vCorner;
in float vInner;
in float vRingEnd;
in float vBandEnd;
in float vOpacity;

void main() {
	float d = length( vCorner );
	if ( d > 1.0 ) discard;
	gl_FragColor = vec4(
		d > vBandEnd ? uHaloColour : d > vRingEnd ? vBand : d > vInner ? uRingColour : vColour,
		vOpacity
	);
}
`;

export function blendOver(material: THREE.Material): void {
  material.blending = THREE.CustomBlending;
  material.blendEquation = THREE.AddEquation;
  material.blendSrc = THREE.SrcAlphaFactor;
  material.blendDst = THREE.OneMinusSrcAlphaFactor;
  material.blendSrcAlpha = THREE.OneFactor;
  material.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
  material.depthTest = false;
  material.depthWrite = false;
}

/** Has `material` draw only where something nearer the eye is drawn already, blended over it. */
export function drawWhereHidden(material: THREE.Material): void {
  blendOver(material);
  material.depthTest = true;
  material.depthFunc = THREE.GreaterDepth;
}

export interface IDotOptions {
  among?: boolean;
  ringed?: boolean;
  opacities?: readonly [number, number];
  sizes?: readonly [number, number];
  front?: boolean;
  /** Draw shaded spheres with a depth of their own and no ring, as location markers are. */
  sphere?: boolean;
}

const f = (value: number) => value.toFixed(3);
const unit = (v: readonly number[]) => {
  const length = Math.hypot(...v);
  return v.map((x) => x / length);
};
type Light = { dir: readonly number[]; color: readonly number[]; share: number };

/**
 * The marker's colour as an expression for GLSL (`vec3`) or WGSL (`vec3f`), from the sRGB colour `c`, the unit normal
 * `n` in view space and the look scale `emph`: lit by the Studio look's lights, with a highlight from the key light
 * (the eye is at the headlight's z) and, on an emphasised marker, a glow and a rim.
 */
export function sphereShading(vec: 'vec3' | 'vec3f', c: string, n: string, emph: string): string {
  const term = ({ dir, color, share }: Light) =>
    `${vec}(${color.map(f).join(', ')}) * (${f(share)} * max(dot(${n}, ${vec}(${unit(dir).map(f).join(', ')})), 0.0))`;
  const light = `${vec}(${f(SPHERE_AMBIENT)} + ${f(SPHERE_SKY)} * ${n}.y) + ${term(SPHERE_KEY)} + ${term(SPHERE_FILL)} + ${term(SPHERE_RIM)}`;
  const [kx, ky, kz] = unit(SPHERE_KEY.dir);
  const half = unit([kx, ky, kz + 1]);
  const spec = `${f(SPHERE_SPECULAR)} * pow(max(dot(${n}, ${vec}(${half.map(f).join(', ')})), 0.0), ${f(SPHERE_SHININESS)})`;
  const base = `(${c} * (${light}) + ${vec}(${spec}))`;
  const emphasised = `mix(${base} + ${c} * ${f(SPHERE_EMPHASIS_GLOW)}, ${vec}(1.0), pow(1.0 - ${n}.z, 2.5) * ${f(SPHERE_EMPHASIS_RIM)})`;
  return `mix(${base}, ${emphasised}, step(${f(SPHERE_EMPHASIS_FROM)}, ${emph}))`;
}

// A location marker: a sphere impostor in the Studio look's lights. The quad is `SPHERE_EDGE_PX` wider than the
// sphere; the fragment shader finds the sphere's normal and depth under each pixel, and fades the edge over one pixel.
// aBead holds the local section radius in µm (0 where unknown) and 1 for a marker on the soma. Where the cells' own
// depth is flat across a segment, as on WebGL, a marker is brought nearer by that radius, so that its own dendrite does
// not hide it.
const SPHERE_VERTEX = /* glsl */ `
uniform vec4 uViewport;
uniform float uRadius;
uniform float uMinRadius;
uniform float uBulge;
uniform float uRing;
uniform float uScale;
in vec3 aContact;
in vec4 aLook;
in vec2 aBead;
out vec3 vColour;
out vec2 vCorner;
out float vInner;
out float vEmph;
out float vRadiusPx;
flat out vec3 vSphere;
${PIXEL_UM}
void main() {
	vec3 c = ( modelViewMatrix * vec4( aContact, 1.0 ) ).xyz;
	float um = pixelUm( c.z ) * uScale;
	bool soma = aBead.y > 0.5;
	float r = max( max( uRadius * aLook.a, soma ? 0.0 : uBulge * aBead.x ), uMinRadius * um );
	float outer = r + uRing * um;
	vInner = r / outer;
	vRadiusPx = r / um;
	vColour = aLook.rgb;
	vEmph = aLook.a;
	vCorner = position.xy;
	vSphere = vec3( c.z, r, aBead.x );
	gl_Position = projectionMatrix * vec4( c.xy + position.xy * outer, c.z, 1.0 );
}
`;

const SPHERE_FRAGMENT = /* glsl */ `
uniform mat4 projectionMatrix;
in vec3 vColour;
in vec2 vCorner;
in float vInner;
in float vEmph;
in float vRadiusPx;
flat in vec3 vSphere;
void main() {
	vec2 s = vCorner / vInner;
	float d = length( s );
	// How many pixels the point is inside the sphere's edge, so the edge fades over one pixel.
	float cover = clamp( ( 1.0 - d ) * vRadiusPx / ${f(SPHERE_EDGE_PX)} + 0.5, 0.0, 1.0 );
	if ( cover <= 0.0 ) discard;
	float side = min( d, 1.0 );
	vec3 n = vec3( d > 1.0 ? s / d : s, sqrt( 1.0 - side * side ) );
	// The sphere's own depth, with the section's radius added where a segment's depth is flat (see above).
	float z = vSphere.x + vSphere.y * n.z + vSphere.z;
	float w = projectionMatrix[ 2 ][ 3 ] * z + projectionMatrix[ 3 ][ 3 ];
	gl_FragDepth = ( projectionMatrix[ 2 ][ 2 ] * z + projectionMatrix[ 3 ][ 2 ] ) / w * 0.5 + 0.5;
	gl_FragColor = vec4( ${sphereShading('vec3', 'vColour', 'n', 'vEmph')}, cover );
}
`;

/**
 * The contacts' material, with a ring one CSS pixel wide on a screen of `pixelRatio`. Dots drawn `among` the cells, as
 * synapses are, have no ring unless `ringed`, and anything nearer the eye hides them. The shader moves them towards the
 * eye by their radius, so that they sit on the surface they lie on. With `sphere`, they are shaded spheres with a depth
 * of their own and no ring (location markers).
 */
export function electrodeMaterial(
  uniforms: ElectrodeUniforms & Pick<ImpostorUniforms, 'uViewport'>,
  pixelRatio: number,
  {
    among = false,
    ringed = !among,
    opacities = [1, 1],
    sizes = [1, 1],
    front = false,
    sphere = false,
  }: IDotOptions = {}
): THREE.ShaderMaterial {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      ...uniforms,
      ...(sphere ? { uBulge: uniforms.uBulge ?? { value: BEAD_BULGE } } : {}),
      uRing: { value: sphere ? SPHERE_EDGE_PX : ringed ? RING_PX * pixelRatio : 0 },
      uBand: { value: ringed && !sphere ? BAND_PX * pixelRatio : 0 },
      uLift: { value: among ? 1 : 0 },
      uOpacities: { value: new THREE.Vector2(...opacities) },
      uSizes: { value: new THREE.Vector2(...sizes) },
      uFront: { value: front ? 1 : 0 },
    },
    vertexShader: sphere ? SPHERE_VERTEX : VERTEX,
    fragmentShader: sphere ? SPHERE_FRAGMENT : FRAGMENT,
    // A sphere's edge is blended over one pixel. It writes its own depth, so that it is hidden by what is nearer the
    // eye and passes through its section (see `SPHERE_VERTEX`).
    transparent: sphere,
    depthTest: among || sphere,
    depthWrite: sphere,
  });
  followViewport(material, uniforms);
  return material;
}

function drawInFront(material: THREE.Material): void {
  blendOver(material);
  material.depthTest = true;
  material.depthWrite = true;
}

export function contactMaterials<U, M extends THREE.Material>(
  uniforms: U,
  fadingUniforms: U,
  make: (uniforms: U, options: IDotOptions) => M
) {
  const contactAmong = make(uniforms, { among: true, ringed: true });
  contactAmong.depthWrite = true;
  const contactHidden = make(fadingUniforms, { among: true, opacities: HIDDEN_OPACITIES });
  drawWhereHidden(contactHidden);
  const contactOver = make(fadingUniforms, {
    opacities: OVER_OPACITIES,
    sizes: OVER_SIZES,
    front: true,
  });
  drawInFront(contactOver);
  return { contactAmong, contactHidden, contactOver };
}

/**
 * Dots in one colour, three floats each in the circuit's frame: an electrode array's contacts, a group of synapses, or
 * a location marker. Only an electrode array has an `id`, by which it is highlighted. A dot with a ring has a band in
 * `band` round it.
 */
export interface DotGroup {
  id?: string;
  color: string;
  band?: string;
  /** How large the dots are drawn, where not highlighted; 1 by default. */
  scale?: number;
  /** For a location marker: the radius in µm of the section it lies on, and whether that is the soma. */
  section?: { radius: number; soma: boolean };
  coordinates: ArrayLike<number>;
}

/** Sets `fade` to run across the dots of `groups`, with `centre` taken off: from one side to the other, seen face on. */
export function fadeAcross(groups: readonly DotGroup[], centre: Vec3, fade: THREE.Vector4): void {
  const box = new THREE.Box3();
  growRoundDots(box, groups, centre, 0);
  if (box.isEmpty()) return;
  const middle = box.getCenter(new THREE.Vector3());
  const half = box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
  const reach = Math.max(half.length() / Math.sqrt(3), LEAST_FADE_REACH_UM);
  fade.set(middle.x, middle.y, middle.z, reach);
}

/**
 * Writes the dots of `groups` into `contacts`, three floats each with `centre` subtracted, their looks into `looks`,
 * four floats each: the colour in sRGB and the scale, and their bands into `bands`, four floats each: the colour in sRGB
 * and 1, or 0 for none. If given, the section's radius and whether it is the soma go into `beads`, two floats each.
 * Returns true where that changed a float.
 */
export function writeDots(
  groups: readonly DotGroup[],
  highlighted: string | null,
  centre: Vec3,
  contacts: Float32Array,
  looks: Float32Array,
  bands: Float32Array,
  beads?: Float32Array
): boolean {
  let changed = false;
  const write = (array: Float32Array, at: number, value: number) => {
    const float = Math.fround(value);
    if (array[at] === float) return;
    array[at] = float;
    changed = true;
  };
  let k = 0;
  for (const group of groups) {
    const lit = group.id !== undefined && group.id === highlighted;
    const own = chroma.valid(group.color) ? group.color : UNREADABLE;
    const colour = lit ? chroma.mix(own, '#ffffff', HIGHLIGHT_LIGHTEN, 'rgb') : chroma(own);
    const look = [...colour.gl().slice(0, 3), lit ? HIGHLIGHT_SCALE : (group.scale ?? 1)];
    const band =
      group.band === undefined
        ? [0, 0, 0, 0]
        : [
            ...chroma(chroma.valid(group.band) ? group.band : UNREADABLE)
              .gl()
              .slice(0, 3),
            1,
          ];
    const xyz = group.coordinates;
    for (let i = 0; i + 2 < xyz.length; i += 3, k++) {
      for (let c = 0; c < 3; c++) write(contacts, 3 * k + c, xyz[i + c] - centre[c]);
      for (let c = 0; c < 4; c++) write(looks, 4 * k + c, look[c]);
      for (let c = 0; c < 4; c++) write(bands, 4 * k + c, band[c]);
      if (beads) {
        write(beads, 2 * k, group.section?.radius ?? 0);
        write(beads, 2 * k + 1, group.section?.soma ? 1 : 0);
      }
    }
  }
  return changed;
}

/** Grows `box` round the dots of `groups`, each reaching `radius` µm from where it is, with `centre` taken off. */
export function growRoundDots(
  box: THREE.Box3,
  groups: readonly DotGroup[],
  centre: Vec3,
  radius: number
): void {
  const corner = new THREE.Vector3();
  for (const { coordinates: xyz } of groups) {
    for (let i = 0; i + 2 < xyz.length; i += 3) {
      corner.set(xyz[i] - centre[0], xyz[i + 1] - centre[1], xyz[i + 2] - centre[2]);
      box.expandByPoint(corner.addScalar(-radius));
      box.expandByPoint(corner.addScalar(2 * radius));
    }
  }
}

export function countDots(groups: readonly DotGroup[]): number {
  let count = 0;
  for (const group of groups) count += Math.floor(group.coordinates.length / 3);
  return count;
}
