import {
  attribute,
  cameraProjectionMatrix,
  dot,
  float,
  instanceIndex,
  max,
  modelViewMatrix,
  normalGeometry,
  positionGeometry,
  step,
  uniform,
  varying,
  vec2,
  vec3,
  vec4,
  viewport,
  wgslFn,
} from 'three/tsl';
import * as THREE from 'three/webgpu';

import {
  BAND_PX,
  contactMaterials,
  dotShading,
  FRONT_DEPTH,
  MARKER_BLEND,
  MARKER_CAP_SHARPNESS,
  MARKER_EDGE_FROM_PX,
  MARKER_EDGE_MIX,
  MARKER_EDGE_PX,
  MARKER_EMPHASIS_FROM,
  MARKER_GHOST_ALPHA,
  MARKER_GHOST_EMPHASISED_ALPHA,
  MARKER_HALO_PX,
  MARKER_HOVER_RAISE_PX,
  MARKER_LIFT,
  MARKER_LIFT_PX,
  MARKER_RAISE_PX,
  MARKER_SECTION_CAP_PX,
  MARKER_SECTION_LOOK_MAX,
  MARKER_SECTION_POWER,
  MARKER_SECTION_SHARE,
  RING_PX,
} from '../electrodes';
import { LEAST_OPACITY, SHADE_LEAST, SHADED_FROM, voxelMaterials } from '../voxels';
import { col, typed, VIEW } from './cells-wgsl';

import type { IDotOptions } from '../electrodes';
import type { DotUniforms, GpuUniforms } from './gpu-uniforms';

/**
 * A dot's corner in clip space, as `electrodes.ts` places it; the second column holds where its ring starts, as a share
 * of the whole radius, its opacity, where its band starts, and where its halo starts.
 */
const dotQuad = wgslFn(
  /* wgsl */ `
fn dotQuad(contact: vec3f, look: vec4f, corner: vec2f, modelView: mat4x4f, projection: mat4x4f, vp: vec4f,
           radius: f32, minRadius: f32, ring: f32, band: f32, lift: f32, scale: f32, fade: vec4f, halo: f32,
           opacities: vec2f, sizes: vec2f, front: f32) -> mat4x4f {
  let c = (modelView * vec4f(contact, 1.0)).xyz;
  let um = pixelUm(c.z, projection, vp) * scale;
  let away = clamp(0.5 + ((modelView * vec4f(fade.xyz, 1.0)).z - c.z) / (2.0 * fade.w), 0.0, 1.0);
  let r = max(radius * look.a, minRadius * um) * mix(sizes.x, sizes.y, away);
  let outer = r + (ring + band + halo) * um;
  let opacity = mix(opacities.x, opacities.y, away);
  let place = projection * vec4f(c.xy + corner * outer, c.z + lift * r, 1.0);
  let z = place.z * mix(1.0, ${FRONT_DEPTH.toFixed(4)}, front);
  return mat4x4f(vec4f(place.x, place.y, z, place.w),
                 vec4f(r / outer, opacity, (r + ring * um) / outer, (r + (ring + band) * um) / outer),
                 vec4f(0.0), vec4f(0.0));
}`,
  [VIEW]
);

const dotColour = wgslFn(/* wgsl */ `
fn dotColour(corner: vec2f, inner: f32, ringEnd: f32, bandEnd: f32, colour: vec3f, ringColour: vec3f,
             band: vec3f, haloColour: vec3f, opacity: f32) -> vec4f {
  let d = length(corner);
  let banded = select(select(colour, ringColour, d > inner), band, d > ringEnd);
  return vec4f(select(banded, haloColour, d > bandEnd), opacity);
}`);

const f = (value: number) => value.toFixed(3);

/**
 * A marker's corner in clip space, as `MARKER_VERTEX` in `electrodes.ts` places it. The columns: that; then the disc's
 * share of the quad's radius, the quad's radius in pixels and whether the outline is drawn. The marker is brought
 * nearer the eye without moving on screen (`lifted`), so the corner offset is scaled with it.
 */
const markerQuad = wgslFn(
  /* wgsl */ `
fn markerQuad(contact: vec3f, look: vec4f, bead: vec2f, corner: vec2f, modelView: mat4x4f, projection: mat4x4f,
              vp: vec4f, markerPx: f32, sectionShare: f32, minRadius: f32, hover: f32, instance: f32, scale: f32) -> mat4x4f {
  let c = (modelView * vec4f(contact, 1.0)).xyz;
  let um = pixelUm(c.z, projection, vp) * scale;
  let sectionPx = select(max(bead.x / um, 0.0), 0.0, bead.y > 0.5);
  let grown = sectionShare * min(look.a, ${f(MARKER_SECTION_LOOK_MAX)}) * pow(sectionPx, ${f(MARKER_SECTION_POWER)});
  let most = sectionShare * ${f(MARKER_SECTION_CAP_PX / MARKER_SECTION_SHARE)} * min(look.a, ${f(MARKER_SECTION_LOOK_MAX)});
  let onSection = grown / pow(1.0 + pow(grown / most, ${f(MARKER_CAP_SHARPNESS)}), 1.0 / ${f(MARKER_CAP_SHARPNESS)});
  let r = pow(pow(max(markerPx * look.a, minRadius), ${f(MARKER_BLEND)}) + pow(onSection, ${f(MARKER_BLEND)}), 1.0 / ${f(MARKER_BLEND)}) * um;
  let hot = instance == hover;
  let outer = r + (${f(MARKER_EDGE_PX)} + select(0.0, ${f(MARKER_HALO_PX)}, hot)) * um;
  let raise = select(select(0.0, ${f(MARKER_RAISE_PX)}, look.a > ${f(MARKER_EMPHASIS_FROM)}), ${f(MARKER_HOVER_RAISE_PX)}, hot) * um;
  let p = lifted(c, ${f(MARKER_LIFT)} * bead.x + ${f(MARKER_LIFT_PX)} * um + raise, projection);
  return mat4x4f(projection * vec4f(p.xy + corner * outer * (p.z / c.z), p.z, 1.0),
                 vec4f(r / outer, outer / um, select(0.0, 1.0, hot), 0.0), vec4f(0.0), vec4f(0.0));
}`,
  [VIEW]
);

/** The marker's colour as `MARKER_FRAGMENT` in `electrodes.ts` has it; its alpha is `ghost` of it where that is on. */
const markerDot = wgslFn(
  /* wgsl */ `
fn markerDot(corner: vec2f, disc: vec3f, colour: vec3f, emph: f32, ringColour: vec3f, ghost: f32) -> vec4f {
  let d = length(corner);
  let past = (d - disc.x) * disc.y;
  let inside = clamp(0.5 - past, 0.0, 1.0);
  let cover = max(inside, disc.z * clamp(${f(MARKER_HALO_PX)} + 0.5 - past, 0.0, 1.0));
  let s = corner / disc.x;
  let edge = clamp(past + 1.5, 0.0, 1.0) * clamp(disc.x * disc.y - ${f(MARKER_EDGE_FROM_PX)}, 0.0, 1.0) * ${f(MARKER_EDGE_MIX)};
  let rgb = mix(ringColour, mix(${dotShading('colour', 's')}, ringColour, edge), inside);
  let fade = select(1.0, select(${f(MARKER_GHOST_ALPHA)}, ${f(MARKER_GHOST_EMPHASISED_ALPHA)}, emph > ${f(MARKER_EMPHASIS_FROM)}), ghost > 0.5);
  return vec4f(rgb, cover * fade);
}`
);

/**
 * Dots of `electrodes.ts` on WebGPU, with their colours written as given, in sRGB. By default they are drawn in front
 * of the cells, with a ring a CSS pixel wide on a screen of `pixelRatio`. With `among`, they are drawn among the cells,
 * with no ring unless `ringed`, hidden by what is nearer the eye, and brought towards the eye by their radius.
 */
function dotMaterial(
  u: GpuUniforms,
  dots: DotUniforms,
  pixelRatio: number,
  {
    among = false,
    ringed = !among,
    opacities = [1, 1],
    sizes = [1, 1],
    front = false,
  }: IDotOptions = {}
): THREE.MeshBasicNodeMaterial {
  const look = attribute('aLook', 'vec4');
  const band = attribute('aBand', 'vec4');
  const quad = typed<'mat4'>(
    dotQuad({
      contact: attribute('aContact', 'vec3'),
      look,
      corner: positionGeometry.xy,
      modelView: modelViewMatrix,
      projection: cameraProjectionMatrix,
      vp: viewport,
      radius: dots.radius,
      minRadius: dots.minRadius,
      ring: ringed ? RING_PX * pixelRatio : 0,
      band: band.w.mul(ringed ? BAND_PX * pixelRatio : 0),
      lift: among ? 1 : 0,
      scale: u.dotScale,
      fade: dots.fade,
      halo: dots.halo,
      opacities: vec2(...opacities),
      sizes: vec2(...sizes),
      front: front ? 1 : 0,
    })
  ).toVar();
  const corner = varying(positionGeometry.xy);
  const material = new THREE.MeshBasicNodeMaterial();
  material.vertexNode = col(quad, 0);
  // Not a fragment node: a fragment node would write nothing to the occlusion's surface (`Occlusion`).
  material.colorNode = typed<'vec4'>(
    dotColour({
      corner,
      inner: varying(col(quad, 1).x),
      ringEnd: varying(col(quad, 1).z),
      bandEnd: varying(col(quad, 1).w),
      colour: varying(look.xyz),
      ringColour: u.ringColour,
      band: varying(band.xyz),
      haloColour: u.haloColour,
      opacity: varying(col(quad, 1).y),
    })
  );
  material.maskNode = corner.length().lessThanEqual(1);
  material.depthTest = among;
  material.depthWrite = false;
  return material;
}

function voxelMaterial(share = 1): THREE.MeshBasicNodeMaterial {
  const look = attribute('aLook', 'vec4');
  const shade = float(SHADE_LEAST).add(
    float(1 - SHADE_LEAST).mul(max(dot(normalGeometry, vec3(...SHADED_FROM)), 0))
  );
  const material = new THREE.MeshBasicNodeMaterial();
  material.positionNode = attribute('aCentre', 'vec3').add(
    positionGeometry.mul(attribute('aSize', 'vec3')).mul(step(LEAST_OPACITY, look.a))
  );
  material.colorNode = vec4(look.xyz.mul(shade), look.a.mul(share));
  return material;
}

/**
 * Location markers of `electrodes.ts` on WebGPU: flat dots with their colours written as given, in sRGB, hidden by what
 * is nearer the eye and writing their own depth, with an edge faded over a pixel, which `transparent` blends. With
 * `ghost`, the dots are drawn only where something nearer hides them, faintly, and write no depth.
 */
function markerMaterial(
  u: GpuUniforms,
  dots: DotUniforms,
  ghost = false
): THREE.MeshBasicNodeMaterial {
  const look = attribute('aLook', 'vec4');
  const quad = typed<'mat4'>(
    markerQuad({
      contact: attribute('aContact', 'vec3'),
      look,
      bead: attribute('aBead', 'vec2'),
      corner: positionGeometry.xy,
      modelView: modelViewMatrix,
      projection: cameraProjectionMatrix,
      vp: viewport,
      markerPx: dots.markerPx,
      sectionShare: dots.sectionShare,
      minRadius: dots.minRadius,
      hover: dots.hover,
      instance: instanceIndex.toFloat(),
      scale: u.dotScale,
    })
  ).toVar();
  const corner = varying(positionGeometry.xy);
  const disc = varying(col(quad, 1).xyz);
  const material = new THREE.MeshBasicNodeMaterial();
  material.vertexNode = col(quad, 0);
  // Not a fragment node: a fragment node would write nothing to the occlusion's surface (`Occlusion`).
  material.colorNode = typed<'vec4'>(
    markerDot({
      corner,
      disc,
      colour: varying(look.xyz),
      emph: varying(look.w),
      ringColour: u.ringColour,
      ghost: uniform(ghost ? 1 : 0),
    })
  );
  // Past the disc's edge and, where hovered, its outline, nothing is drawn, and no depth written.
  material.maskNode = corner
    .length()
    .sub(disc.x)
    .mul(disc.y)
    .lessThan(disc.z.mul(MARKER_HALO_PX).add(0.5));
  material.transparent = true;
  material.depthTest = true;
  material.depthWrite = !ghost;
  if (ghost) material.depthFunc = THREE.GreaterDepth;
  return material;
}

/** The electrodes', boxes', synapses' and markers' materials on WebGPU. */
export function dotMaterials(u: GpuUniforms, pixelRatio: number) {
  return {
    electrode: dotMaterial(u, u.electrodes, pixelRatio),
    ...contactMaterials(u.amongContacts, u.fadingContacts, (dots, options) =>
      dotMaterial(u, dots, pixelRatio, options)
    ),
    ...voxelMaterials(voxelMaterial),
    synapse: dotMaterial(u, u.synapses, pixelRatio, { among: true }),
    marker: markerMaterial(u, u.markers),
    markerGhost: markerMaterial(u, u.markers, true),
  };
}
