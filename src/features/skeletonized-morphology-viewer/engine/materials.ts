import * as THREE from 'three';

import { InnerKind } from '../helpers';
import { Alpha, SECTION_PICK, SOMA_PICK, STATE_WIDTH } from './paint';

import type { TInnerKind, TSharedUniforms, TShellUniforms } from '../types';

const texel = (id: string) => `ivec2(${id} % ${STATE_WIDTH}, ${id} / ${STATE_WIDTH})`;

/** A spine's state as `st`, from its `spineId`. */
const SPINE_STATE = `int id = int(spineId);
  vec4 st = texelFetch(tSpineState, ${texel('id')}, 0);`;
/** A tube vertex of no section: grey, as a soma row is painted. */
const UNASSIGNED = 'vec4(0.5, 0.5, 0.5, 1.0)';
/** Halfway between two alphas, as a shader reads them. */
const between = (a: number, b: number) => ((a + b) / 2 / 255).toFixed(3);
/** A value per state, from the alpha it is painted with. */
const byState = (value: { normal: number; arborHover: number; hover: number; selected: number }) =>
  `(st.a > ${between(Alpha.Normal, Alpha.ArborHover)} ? ${value.normal.toFixed(2)}
    : st.a > ${between(Alpha.ArborHover, Alpha.Hover)} ? ${value.arborHover.toFixed(2)}
    : st.a > ${between(Alpha.Hover, Alpha.Selected)} ? ${value.hover.toFixed(2)}
    : ${value.selected.toFixed(2)})`;
const GLOW = byState({ normal: 0, arborHover: 0.12, hover: 0.3, selected: 0.55 });
/** Towards white under the pointer: a glow in its own colour can't show on one as strong as the neurites' red. */
const PALER_UNDER_POINTER = `vTint = mix(vTint, vec3(1.0), ${byState({ normal: 0, arborHover: 0.08, hover: 0.4, selected: 0 })});`;

/** Off the screen where the state's alpha says hidden. */
const HIDE_IF_OFF = 'if (st.a < 0.05) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);';

/** A value as the four bytes of the value plus one, as `cellNearMiddle` reads them back. */
const PICK_ENCODE = /* glsl */ `
  vec4 pickBytes(int value) {
    int n = value + 1;
    return vec4(float(n & 255), float((n >> 8) & 255), float((n >> 16) & 255), float((n >> 24) & 255)) / 255.0;
  }`;

/** A spine, section or soma surface: tinted by its state texture, drawn over the EM mesh, darkened by the forward AO. */
export function innerMaterial(
  shared: TSharedUniforms,
  kind: TInnerKind,
  color: THREE.ColorRepresentation,
  merged = false
): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.55,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  const tinted = kind !== InnerKind.Plain;
  material.customProgramCacheKey = () => `spiny-inner-${kind}-${merged}`;
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared);
    const state =
      kind === InnerKind.Spine
        ? `${SPINE_STATE}
           ${merged ? `if (texelFetch(tSwapped, ${texel('id')}, 0).r > 0.5) st.a = 0.0;` : ''}`
        : `int id = int(sectionRow);
           vec4 st = id < 0 ? ${UNASSIGNED} : texelFetch(tSectionState, ${texel('id')}, 0);`;
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uInnerBias;
         ${kind === InnerKind.Spine ? 'attribute float spineId; uniform sampler2D tSpineState; uniform sampler2D tSwapped;' : ''}
         ${kind === InnerKind.Section ? 'attribute float sectionRow; uniform sampler2D tSectionState;' : ''}
         ${tinted ? 'varying vec3 vTint; varying float vGlow;' : ''}`
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
         {
           vec4 nearer = projectionMatrix * (mvPosition + vec4(0.0, 0.0, uInnerBias, 0.0));
           gl_Position.z = nearer.z / nearer.w * gl_Position.w;
         }
         ${
           tinted
             ? `${state}
                vTint = pow(st.rgb, vec3(2.2));
                vGlow = ${GLOW};
                ${kind === InnerKind.Section ? PALER_UNDER_POINTER : ''}
                ${HIDE_IF_OFF}`
             : ''
}`
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform sampler2D tForwardAO;
         uniform float uAOAmount;
         uniform vec2 uBufferSize;
         ${tinted ? 'varying vec3 vTint; varying float vGlow;' : ''}`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>\n${tinted ? 'diffuseColor.rgb = vTint;' : ''}`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>\n${tinted ? 'totalEmissiveRadiance += vTint * vGlow;' : ''}`
      )
      .replace(
        '#include <opaque_fragment>',
        `outgoingLight *= mix(1.0, texture2D(tForwardAO, gl_FragCoord.xy / uBufferSize).r, uAOAmount);
         #include <opaque_fragment>`
      );
  };
  return material;
}

/** Shared by both shell passes, `invariant` so that their depths match exactly. */
const SHELL_VERTEX = /* glsl */ `
  invariant gl_Position;
  varying vec3 vN;
  void main() {
    #ifndef DEPTH_ONLY
    vN = normalize(normalMatrix * normal);
    #endif
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const SHELL_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uFresnel;
  uniform float uPower;
  varying vec3 vN;
  void main() {
    vec3 n = normalize(vN);
    if (!gl_FrontFacing) n = -n;
    float rim = pow(1.0 - clamp(n.z, 0.0, 1.0), uPower);
    float alpha = uOpacity * mix(1.0, rim, uFresnel);
    float light = 0.62 + 0.38 * max(dot(n, normalize(vec3(0.35, 0.7, 0.6))), 0.0);
    gl_FragColor = vec4(uColor * light, alpha);
  }`;

/** The EM mesh seen through: its nearest surface only, which a depth pass in front of it leaves (`shellDepth`). */
export function shellMaterial(uniforms: TShellUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: SHELL_VERTEX,
    fragmentShader: SHELL_FRAGMENT,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    depthFunc: THREE.LessEqualDepth,
  });
}

/** The EM mesh's depth, drawn before its colour, so that only its nearest surface is seen. */
export function shellDepth(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    defines: { DEPTH_ONLY: '' },
    vertexShader: SHELL_VERTEX,
    fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }',
    colorWrite: false,
    side: THREE.DoubleSide,
    transparent: true,
  });
}

/** What the pick draws: `value`, an int expression, as the four bytes `cellNearMiddle` reads; `after` moves the vertex. */
function pickMaterial(
  value: string,
  declarations = '',
  after = '',
  uniforms: Record<string, THREE.IUniform> = {}
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      ${declarations}
      flat varying vec4 vId;
      ${PICK_ENCODE}
      void main() {
        vId = pickBytes(${value});
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        ${after}
      }`,
    fragmentShader: /* glsl */ `
      flat varying vec4 vId;
      void main() { gl_FragColor = vId; }`,
    side: THREE.DoubleSide,
  });
}

/** A spine's number, hidden spines left out. */
export const spinePickMaterial = (shared: TSharedUniforms) =>
  pickMaterial(
    'int(spineId)',
    'attribute float spineId; uniform sampler2D tSpineState;',
    `${SPINE_STATE}\n${HIDE_IF_OFF}`,
    { tSpineState: shared.tSpineState }
  );

/** Each tube vertex's section; none for a vertex of no section. */
export const sectionPickMaterial = () =>
  pickMaterial(
    `int(sectionRow) < 0 ? -1 : ${SECTION_PICK} + int(sectionRow)`,
    'attribute float sectionRow;'
  );

export const somaPickMaterial = () => pickMaterial(`${SOMA_PICK}`);

/** A dot a spine at its position, the size of `size` device pixels; hidden spines left out. */
/** Round dots of one fill and rim colour, `size` device pixels across. */
export function pointMaterial(
  size: { value: number },
  fill: string,
  rim: string
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSize: size,
      uFill: { value: new THREE.Color(fill) },
      uRim: { value: new THREE.Color(rim) },
    },
    vertexShader: /* glsl */ `
      uniform float uSize;
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = uSize;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uFill;
      uniform vec3 uRim;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        gl_FragColor = vec4(d > 0.34 ? uRim : uFill, 1.0);
        #include <colorspace_fragment>
      }`,
    depthTest: false,
    transparent: true,
  });
}

export function dotMaterial(
  shared: TSharedUniforms,
  size: { value: number },
  scale: number,
  color: string
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      tSpineState: shared.tSpineState,
      uSize: size,
      uScale: { value: scale },
      uColor: { value: new THREE.Color(color) },
    },
    vertexShader: /* glsl */ `
      attribute float spineId;
      uniform sampler2D tSpineState;
      uniform float uSize;
      uniform float uScale;
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        ${SPINE_STATE}
        ${HIDE_IF_OFF}
        gl_PointSize = uSize * uScale;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        gl_FragColor = vec4(d > 0.36 ? uColor * 0.25 : uColor, 1.0);
        #include <colorspace_fragment>
      }`,
    depthTest: false,
    transparent: true,
  });
}
