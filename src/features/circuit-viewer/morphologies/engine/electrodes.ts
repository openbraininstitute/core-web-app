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

import { followViewport, type ImpostorUniforms, LIFTED, PIXEL_UM } from './impostors';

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
 * How a location marker is drawn: a camera-facing dot of a fixed size on screen, not a sphere in the scene. It is a flat
 * disc with a faint shade (a little lighter towards the upper left, a little darker at the rim) in the colour it was
 * given, in sRGB, so that it matches its legend swatch.
 *
 * Sizes are radii in CSS pixels. `MARKER_BASE_PX` is the radius of a marker with no emphasis (a 2.5 px dot); the look
 * scale a marker comes with (`aLook.a`: 1 when nothing is emphasised, more for the emphasised strategy, less for the
 * others) multiplies it. The marker size setting (Small, Medium, Large) scales it (`markerLimits`), and `MARKER_FLOOR_PX` is the least.
 */
export const MARKER_BASE_PX = 1.25;
export const MARKER_FLOOR_PX = 0.75;
/** The width, in device pixels, of the marker's antialiased edge. */
export const MARKER_EDGE_PX = 1;
/** The width, in device pixels, of the outline of the marker the pointer is on. */
export const MARKER_HALO_PX = 1.5;
/** A look scale above this marks an emphasised marker. */
export const MARKER_EMPHASIS_FROM = 1.05;
/**
 * A marker is brought this many times its section's radius nearer the eye, so that it is in front of its own dendrite
 * and not hidden inside it, without moving on screen. An emphasised marker is brought nearer by `MARKER_RAISE_PX`
 * more, and the one under the pointer by `MARKER_HOVER_RAISE_PX`, in device pixels' worth of depth, so that they win
 * over the markers beside them.
 */
export const MARKER_LIFT = 2.2;
export const MARKER_LIFT_PX = 2;
export const MARKER_RAISE_PX = 2;
export const MARKER_HOVER_RAISE_PX = 6;
/**
 * Where a marker is behind the cells' surfaces it is still drawn, faintly, so that a location is never lost to
 * occlusion: with this opacity, and this one if it is emphasised.
 */
export const MARKER_GHOST_ALPHA = 0.3;
export const MARKER_GHOST_EMPHASISED_ALPHA = 0.55;
/**
 * The marker's radius in CSS pixels at a look scale of 1, and the least radius, for a marker size setting that scales
 * the automatic sizes by `scale` (1 is Medium: `MARKER_BASE_PX` and `MARKER_SECTION_SHARE` as they are), and the share
 * of its section's radius it is at least. The floor scales too. The pixel sizes follow the setting fully, so the presets stay far apart zoomed out; the section share follows it fully below Medium and by its square root above, so Large does not swell past its section zoomed in.
 */
export function markerLimits(scale: number): {
  basePx: number;
  floorPx: number;
  sectionShare: number;
} {
  const k = Number.isFinite(scale) && scale > 0 ? scale : 1;
  return {
    basePx: MARKER_BASE_PX * k,
    floorPx: MARKER_FLOOR_PX * k,
    sectionShare: MARKER_SECTION_SHARE * (k <= 1 ? k : Math.sqrt(k)),
  };
}
/**
 * A marker's drawn radius in CSS pixels, as `MARKER_VERTEX` (and its WGSL twin) compute it: `look` is its look scale,
 * `sectionPx` the radius of its section on screen (0 on the soma, or where the section is not known). For the tests and
 * for reading the sizes; the shaders do not call it.
 */
export function markerRadiusPx(scale: number, look: number, sectionPx: number): number {
  const { basePx, floorPx, sectionShare } = markerLimits(scale);
  const pixelTerm = Math.max(basePx * look, floorPx);
  const grown =
    sectionShare *
    Math.min(look, MARKER_SECTION_LOOK_MAX) *
    Math.max(sectionPx, 0) ** MARKER_SECTION_POWER;
  const most =
    (sectionShare / MARKER_SECTION_SHARE) *
    MARKER_SECTION_CAP_PX *
    Math.min(look, MARKER_SECTION_LOOK_MAX);
  const sectionTerm =
    grown / (1 + (grown / most) ** MARKER_CAP_SHARPNESS) ** (1 / MARKER_CAP_SHARPNESS);
  return (pixelTerm ** MARKER_BLEND + sectionTerm ** MARKER_BLEND) ** (1 / MARKER_BLEND);
}
/**
 * Zoomed in on a branch, a dot of a few pixels would be lost on a section many pixels wide, so a marker on a dendrite
 * or axon also has a section term: `MARKER_SECTION_SHARE x min(look, MARKER_SECTION_LOOK_MAX) x sectionPx ^ MARKER_SECTION_POWER`
 * (in px; `MARKER_SECTION_SHARE` is that term's size at a section radius of 1 px). Its exponent is below 1, so the marker
 * grows with the zoom but more slowly than the dendrite: it takes a smaller share of the dendrite's width the closer you
 * are. The pixel term (whole-cell size) and the section term are combined by a p-norm (`MARKER_BLEND`, a soft maximum),
 * so there is no kink where one takes over. On the soma it is not widened. Tuning knobs:
 * - `MARKER_SECTION_SHARE`: the section term's size; raise it for larger markers close up.
 * - `MARKER_SECTION_POWER`: lower it for markers that shrink faster relative to the dendrite (1 is linear, as before).
 * - `MARKER_BLEND`: higher is closer to a hard maximum (sharper transition); the whole-cell sizes are unchanged for any value.
 * - `MARKER_SECTION_LOOK_MAX`: the cap on the look scale in the section term, so emphasised markers do not grow without bound.
 */
export const MARKER_SECTION_SHARE = 0.6;
export const MARKER_SECTION_POWER = 0.8;
export const MARKER_BLEND = 6;
export const MARKER_SECTION_LOOK_MAX = 1.4;
/**
 * The upper limit of the section term at extreme zoom (a radius in px, for Medium at a look scale of 1; it scales with the
 * marker size setting's share and with the look scale, like the term itself): `t / (1 + (t / most) ^ n) ^ (1 / n)`, which
 * is monotonic, continuous and close to `t` well below `most` (under 1 % at 60 % of it) and tends to `most`. Medium is then
 * at most about 18 px across when idle and 25 px emphasised, Small 14 / 20 px, Large 23 / 32 px. Tuning knobs:
 * `MARKER_SECTION_CAP_PX` (the limit) and `MARKER_CAP_SHARPNESS` (n; higher is a sharper bend). To revert, remove the
 * division by the cap in `markerRadiusPx`, `MARKER_VERTEX` and `markerQuad`.
 */
export const MARKER_SECTION_CAP_PX = 9;
export const MARKER_CAP_SHARPNESS = 6;
export interface ElectrodeUniforms {
  /** A contact's radius, in µm. */
  uRadius: { value: number };
  /** The least radius a contact is drawn with, in device pixels. */
  uMinRadius: { value: number };
  /** A location marker's radius at a look scale of 1, in device pixels (see `markerLimits`). */
  uMarkerPx?: { value: number };
  /** The share of its section's radius a location marker is at least (see `MARKER_SECTION_SHARE`). */
  uSectionShare?: { value: number };
  /** The instance of the location marker the pointer is on, -1 for none. */
  uHover?: { value: number };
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
  /** Draw flat dots of a size on screen with a depth of their own and no ring, as location markers are. */
  marker?: boolean;
  /** With `marker`: draw only where the marker is hidden, faintly, writing no depth. */
  ghost?: boolean;
}

const f = (value: number) => value.toFixed(3);

/**
 * The marker's colour as an expression for GLSL or WGSL (the same in both), from the sRGB colour `c` and the position
 * `s` in the disc, from -1 to 1 each way: a faint shade, lighter towards the upper left, darker at the rim. The
 * darker rim is what sets a dot apart from a section of a near colour (a pink dot on a magenta apical dendrite).
 */
export const MARKER_SHADE_CENTRE = 1.2;
export const MARKER_SHADE_RIM = 0.95;
export const MARKER_SHADE_TILT = 0.06;
/** How far the dot's last pixel inside its edge goes to the theme's foreground colour. */
export const MARKER_EDGE_MIX = 0.25;
/** The dot radius, in device pixels, from which the hairline starts, in full a pixel later. */
export const MARKER_EDGE_FROM_PX = 1.75;
export function dotShading(c: string, s: string): string {
  const r2 = `min(dot(${s}, ${s}), 1.0)`;
  const shade = `(${f(MARKER_SHADE_CENTRE)} - ${f(MARKER_SHADE_CENTRE - MARKER_SHADE_RIM)} * ${r2} * ${r2} + ${f(MARKER_SHADE_TILT)} * (0.7 * ${s}.y - 0.5 * ${s}.x))`;
  return `(${c} * ${shade})`;
}

// A location marker: a flat dot facing the camera, of a size in device pixels. Its quad is wider than the disc by the
// antialiased edge, and by the outline where the pointer is on it. aBead holds the local section radius in µm (0 where
// unknown) and 1 on the soma. The marker is brought nearer the eye by that radius (see `MARKER_LIFT`), which does not move it on screen.
// vDisc: the disc's share of the quad's radius, the quad's radius in pixels, and 1 where the outline is drawn.
const MARKER_VERTEX = /* glsl */ `
uniform vec4 uViewport;
uniform float uMarkerPx;
uniform float uSectionShare;
uniform float uMinRadius;
uniform float uHover;
uniform float uScale;
in vec3 aContact;
in vec4 aLook;
in vec2 aBead;
out vec3 vColour;
out vec2 vCorner;
out vec3 vDisc;
out float vEmph;
${PIXEL_UM}
${LIFTED}
void main() {
	vec3 c = ( modelViewMatrix * vec4( aContact, 1.0 ) ).xyz;
	float um = pixelUm( c.z ) * uScale;
	float sectionPx = aBead.y > 0.5 ? 0.0 : max( aBead.x / um, 0.0 );
	float grown = uSectionShare * min( aLook.a, ${f(MARKER_SECTION_LOOK_MAX)} ) * pow( sectionPx, ${f(MARKER_SECTION_POWER)} );
	float most = uSectionShare * ${f(MARKER_SECTION_CAP_PX / MARKER_SECTION_SHARE)} * min( aLook.a, ${f(MARKER_SECTION_LOOK_MAX)} );
	float onSection = grown / pow( 1.0 + pow( grown / most, ${f(MARKER_CAP_SHARPNESS)} ), 1.0 / ${f(MARKER_CAP_SHARPNESS)} );
	float r = pow( pow( max( uMarkerPx * aLook.a, uMinRadius ), ${f(MARKER_BLEND)} ) + pow( onSection, ${f(MARKER_BLEND)} ), 1.0 / ${f(MARKER_BLEND)} ) * um;
	bool hot = float( gl_InstanceID ) == uHover;
	float outer = r + ( ${f(MARKER_EDGE_PX)} + ( hot ? ${f(MARKER_HALO_PX)} : 0.0 ) ) * um;
	float raise = ( hot ? ${f(MARKER_HOVER_RAISE_PX)} : aLook.a > ${f(MARKER_EMPHASIS_FROM)} ? ${f(MARKER_RAISE_PX)} : 0.0 ) * um;
	vec3 p = lifted( c, ${f(MARKER_LIFT)} * aBead.x + ${f(MARKER_LIFT_PX)} * um + raise );
	vDisc = vec3( r / outer, outer / um, hot ? 1.0 : 0.0 );
	vColour = aLook.rgb;
	vEmph = aLook.a;
	vCorner = position.xy;
	gl_Position = projectionMatrix * vec4( p.xy + position.xy * outer * ( p.z / c.z ), p.z, 1.0 );
}
`;

const MARKER_FRAGMENT = /* glsl */ `
uniform vec3 uRingColour;
uniform float uGhost;
in vec3 vColour;
in vec2 vCorner;
in vec3 vDisc;
in float vEmph;
void main() {
	float d = length( vCorner );
	// How many pixels the point is past the disc's edge: the edge fades over one pixel, the outline lies outside it.
	float past = ( d - vDisc.x ) * vDisc.y;
	float disc = clamp( 0.5 - past, 0.0, 1.0 );
	float cover = max( disc, vDisc.z * clamp( ${f(MARKER_HALO_PX)} + 0.5 - past, 0.0, 1.0 ) );
	if ( cover <= 0.0 ) discard;
	vec2 s = vCorner / vDisc.x;
	// On a dot of more than MARKER_EDGE_FROM_PX, the last pixel inside the edge is drawn part of the way to the theme's
	// foreground: a hairline that sets the dot apart from a section of a near colour. A smaller dot would be all edge.
	float edge = clamp( past + 1.5, 0.0, 1.0 ) * clamp( vDisc.x * vDisc.y - ${f(MARKER_EDGE_FROM_PX)}, 0.0, 1.0 ) * ${f(MARKER_EDGE_MIX)};
	vec3 rgb = mix( uRingColour, mix( ${dotShading('vColour', 's')}, uRingColour, edge ), disc );
	float fade = uGhost > 0.5 ? ( vEmph > ${f(MARKER_EMPHASIS_FROM)} ? ${f(MARKER_GHOST_EMPHASISED_ALPHA)} : ${f(MARKER_GHOST_ALPHA)} ) : 1.0;
	gl_FragColor = vec4( rgb, cover * fade );
}
`;

/**
 * The contacts' material, with a ring one CSS pixel wide on a screen of `pixelRatio`. Dots drawn `among` the cells, as
 * synapses are, have no ring unless `ringed`, and anything nearer the eye hides them. The shader moves them towards the
 * eye by their radius, so that they sit on the surface they lie on. With `marker`, they are flat dots of a size on
 * screen, in front of their own section, hidden by what is nearer the eye and writing their own depth (location
 * markers). With `ghost` too, they are drawn only where they are hidden, faintly, and write no depth.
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
    marker = false,
    ghost = false,
  }: IDotOptions = {}
): THREE.ShaderMaterial {
  const material = new THREE.ShaderMaterial({
    uniforms: marker
      ? {
          ...uniforms,
          uMarkerPx: uniforms.uMarkerPx ?? { value: MARKER_BASE_PX },
          uSectionShare: uniforms.uSectionShare ?? { value: MARKER_SECTION_SHARE },
          uHover: uniforms.uHover ?? { value: -1 },
          uGhost: { value: ghost ? 1 : 0 },
        }
      : {
          ...uniforms,
          uRing: { value: ringed ? RING_PX * pixelRatio : 0 },
          uBand: { value: ringed ? BAND_PX * pixelRatio : 0 },
          uLift: { value: among ? 1 : 0 },
          uOpacities: { value: new THREE.Vector2(...opacities) },
          uSizes: { value: new THREE.Vector2(...sizes) },
          uFront: { value: front ? 1 : 0 },
        },
    vertexShader: marker ? MARKER_VERTEX : VERTEX,
    fragmentShader: marker ? MARKER_FRAGMENT : FRAGMENT,
    // A marker's edge is blended over one pixel. A marker is hidden by what is nearer the eye; its ghost shows only
    // where it is hidden.
    transparent: marker,
    depthTest: among || marker,
    depthWrite: marker && !ghost,
    depthFunc: ghost ? THREE.GreaterDepth : THREE.LessEqualDepth,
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
