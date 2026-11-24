import {
  attribute,
  cameraProjectionMatrix,
  dot,
  float,
  max,
  modelViewMatrix,
  normalGeometry,
  positionGeometry,
  step,
  varying,
  vec2,
  vec3,
  vec4,
  viewport,
  wgsl,
  wgslFn,
} from 'three/tsl';
import * as THREE from 'three/webgpu';

import {
  BAND_PX,
  contactMaterials,
  FRONT_DEPTH,
  RING_PX,
  SPHERE_EDGE_PX,
  sphereShading,
} from '../electrodes';
import { LEAST_OPACITY, SHADE_LEAST, SHADED_FROM, voxelMaterials } from '../voxels';
import { col, flat, typed, VIEW } from './cells-wgsl';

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
 * A marker's corner in clip space, as `SPHERE_VERTEX` in `electrodes.ts` places it. The columns: that; then where the
 * sphere's edge starts as a share of the quad's radius and its radius in pixels; then the centre's view depth, the
 * radius and the depth added. The tubes of the look write their own depth here, so only a marker on the soma is
 * brought nearer, by the soma's radius, to lie on its front.
 */
const sphereQuad = wgslFn(
  /* wgsl */ `
fn sphereQuad(contact: vec3f, look: vec4f, bead: vec2f, corner: vec2f, modelView: mat4x4f, projection: mat4x4f,
              vp: vec4f, radius: f32, minRadius: f32, bulge: f32, ring: f32, scale: f32) -> mat4x4f {
  let c = (modelView * vec4f(contact, 1.0)).xyz;
  let um = pixelUm(c.z, projection, vp) * scale;
  let soma = bead.y > 0.5;
  let r = max(max(radius * look.a, select(bulge * bead.x, 0.0, soma)), minRadius * um);
  let outer = r + ring * um;
  return mat4x4f(projection * vec4f(c.xy + corner * outer, c.z, 1.0), vec4f(r / outer, r / um, 0.0, 0.0),
                 vec4f(c.z, r, select(0.0, bead.x, soma), 0.0), vec4f(0.0));
}`,
  [VIEW]
);

/** The sphere's coordinates under a pixel: the unit normal in view space, and in w how far out, past 1 outside it. */
const SPHERE_POINT = wgsl(/* wgsl */ `
fn spherePoint(corner: vec2f, inner: f32) -> vec4f {
  let s = corner / inner;
  let d = length(s);
  let side = min(d, 1.0);
  return vec4f(select(s, s / max(d, 1e-6), d > 1.0), sqrt(max(1.0 - side * side, 0.0)), d);
}`);

/** The marker's colour: the shading of `electrodes.ts`' `sphereShading`, with the edge faded over a pixel. */
const dotSphere = wgslFn(
  /* wgsl */ `
fn dotSphere(corner: vec2f, inner: f32, radiusPx: f32, colour: vec3f, emph: f32) -> vec4f {
  let p = spherePoint(corner, inner);
  let n = p.xyz;
  let cover = clamp((1.0 - p.w) * radiusPx / ${f(SPHERE_EDGE_PX)} + 0.5, 0.0, 1.0);
  return vec4f(${sphereShading('vec3f', 'colour', 'n', 'emph')}, cover);
}`,
  [SPHERE_POINT]
);

/** The marker's depth as the depth buffer stores it: the sphere's own, as `SPHERE_FRAGMENT` writes it. */
const sphereDepth = wgslFn(
  /* wgsl */ `
fn sphereDepth(corner: vec2f, inner: f32, sphere: vec3f, projection: mat4x4f) -> f32 {
  let p = spherePoint(corner, inner);
  let clip = projection * vec4f(0.0, 0.0, sphere.x + sphere.y * p.z + sphere.z, 1.0);
  return clip.z / clip.w;
}`,
  [SPHERE_POINT]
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
 * Location markers of `electrodes.ts` on WebGPU: spheres in the Studio look's lights, with their colours written as
 * given, in sRGB. Each writes its own depth, so that it is hidden by what is nearer the eye and passes through the
 * dendrite it lies on, and fades its edge over a pixel, which `transparent` blends.
 */
function sphereMaterial(u: GpuUniforms, dots: DotUniforms): THREE.MeshBasicNodeMaterial {
  const look = attribute('aLook', 'vec4');
  const quad = typed<'mat4'>(
    sphereQuad({
      contact: attribute('aContact', 'vec3'),
      look,
      bead: attribute('aBead', 'vec2'),
      corner: positionGeometry.xy,
      modelView: modelViewMatrix,
      projection: cameraProjectionMatrix,
      vp: viewport,
      radius: dots.radius,
      minRadius: dots.minRadius,
      bulge: dots.bulge,
      ring: SPHERE_EDGE_PX,
      scale: u.dotScale,
    })
  ).toVar();
  const corner = varying(positionGeometry.xy);
  const inner = varying(col(quad, 1).x);
  const material = new THREE.MeshBasicNodeMaterial();
  material.vertexNode = col(quad, 0);
  // Not a fragment node: a fragment node would write nothing to the occlusion's surface (`Occlusion`).
  material.colorNode = typed<'vec4'>(
    dotSphere({
      corner,
      inner,
      radiusPx: varying(col(quad, 1).y),
      colour: varying(look.xyz),
      emph: varying(look.w),
    })
  );
  material.depthNode = typed<'float'>(
    sphereDepth({
      corner,
      inner,
      sphere: flat(typed<'vec3'>(col(quad, 2).xyz)),
      projection: cameraProjectionMatrix,
    })
  );
  material.transparent = true;
  material.maskNode = corner.length().lessThanEqual(1);
  material.depthTest = true;
  material.depthWrite = true;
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
    marker: sphereMaterial(u, u.markers),
  };
}
