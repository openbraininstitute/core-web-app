import * as THREE from 'three';

const NOISE_GLSL = /* glsl */ `
float brainHash( vec3 p ) {
	p = fract( p * 0.3183099 + vec3( 0.71, 0.113, 0.419 ) );
	p *= 17.0;
	return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) );
}
float brainNoise( vec3 x ) {
	vec3 i = floor( x ), f = fract( x );
	f = f * f * ( 3.0 - 2.0 * f );
	return mix(
		mix( mix( brainHash( i ), brainHash( i + vec3( 1, 0, 0 ) ), f.x ),
			mix( brainHash( i + vec3( 0, 1, 0 ) ), brainHash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
		mix( mix( brainHash( i + vec3( 0, 0, 1 ) ), brainHash( i + vec3( 1, 0, 1 ) ), f.x ),
			mix( brainHash( i + vec3( 0, 1, 1 ) ), brainHash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ),
		f.z );
}
`;

export const DISSOLVE_GLSL = /* glsl */ `
uniform float uCut;
uniform float uOpens;
uniform float uReveal;
varying vec3 vBrain;
${NOISE_GLSL}
float dissolveEdge() {
	float edge = 0.0;
#ifdef DISSOLVES
	if ( uOpens > 0.0 ) {
		float cut = mix( 1.05, uCut, uOpens );
		if ( vBrain.x > cut ) discard;
		edge = smoothstep( cut - 0.004, cut, vBrain.x );
	}
	if ( uReveal < 1.0 ) {
		float n = 0.65 * brainNoise( vBrain * 9.0 ) + 0.35 * brainNoise( vBrain * 23.0 );
		float left = uReveal * 1.12 - n;
		if ( left < 0.0 ) discard;
		edge = max( edge, 1.0 - smoothstep( 0.0, 0.08, left ) );
	}
#endif
	return edge;
}
`;

export const QUAD_VERTEX =
  'varying vec2 vUv;\nvoid main() {\n\tvUv = uv;\n\tgl_Position = vec4( position.xy, 0.0, 1.0 );\n}';

interface IUniform<T> {
  value: T;
}

export interface ISharedUniforms {
  uCut: IUniform<number>;
}

export interface ILookUniforms extends ISharedUniforms {
  uSheen: IUniform<number>;
  uGrooves: IUniform<number>;
  uXray: IUniform<number>;
}

export interface ITissueUniforms extends ILookUniforms {
  uOpens: IUniform<number>;
  uReveal: IUniform<number>;
  uHover: IUniform<number>;
  uColor: IUniform<THREE.Color>;
  uOwn: IUniform<THREE.Color>;
}

export function tissueUniforms(shared: ILookUniforms): ITissueUniforms {
  return {
    ...shared,
    uOpens: { value: 0 },
    uReveal: { value: 0 },
    uHover: { value: 0 },
    uColor: { value: new THREE.Color() },
    uOwn: { value: new THREE.Color() },
  };
}

const TISSUE_VERTEX = /* glsl */ `
attribute float fold;
varying float vFold;
varying vec3 vBrain;
varying vec3 vSide;
varying vec3 vAt;
void main() {
	vFold = fold;
	vBrain = position;
	vSide = normalMatrix * normal;
	vec4 at = modelViewMatrix * vec4( position, 1.0 );
	vAt = at.xyz;
	gl_Position = projectionMatrix * at;
}
`;

const TISSUE_FRAGMENT = /* glsl */ `
#define PER_PI 0.31830989
uniform float uHover;
uniform float uSheen;
uniform float uGrooves;
uniform float uXray;
uniform vec3 uColor;
uniform vec3 uOwn;
varying float vFold;
varying vec3 vSide;
varying vec3 vAt;
${DISSOLVE_GLSL}
const vec3 KEY = vec3( -0.4260, 0.6086, 0.6694 );
const vec3 KEY_LIGHT = vec3( 2.10, 1.85, 1.61 );
const vec3 BACK = vec3( 0.7317, 0.3049, -0.6097 );
const vec3 BACK_LIGHT = vec3( 0.39, 0.85, 1.90 );
const vec3 LOW = vec3( -0.8300, -0.4842, -0.2767 );
const vec3 LOW_LIGHT = vec3( 0.70, 0.24, 0.37 );
const vec3 SKY = vec3( 0.63, 0.69, 0.85 );
const vec3 GROUND = vec3( 0.09, 0.04, 0.12 );
float gloss( float nh, float nl, float nv, float a2 ) {
	float d = nh * nh * ( a2 - 1.0 ) + 1.0;
	return 0.0143 * a2 * nl / ( d * d * ( nl + nv ) );
}
void main() {
	float edge = dissolveEdge();
	vec3 tissue = mix( uColor, uOwn, uHover ) * ( 1.0 + 0.55 * uHover );
	vec3 n = normalize( vSide );
	vec3 v = normalize( - vAt );
	if ( ! gl_FrontFacing ) n = - n;
	float nv = clamp( abs( dot( n, v ) ), 0.001, 1.0 );
	float away = 1.0 - nv;
	float grazing = away * away * away;
	if ( uXray > 0.5 ) {
		gl_FragColor = vec4( tissue * ( 0.018 + 0.42 * grazing + 0.3 * uHover ) + tissue * edge * 0.3, 0.0 );
		return;
	}
	vec3 light;
	if ( ! gl_FrontFacing ) {
		light = tissue * ( 0.5 + 0.1 * brainNoise( vBrain * 70.0 ) );
	} else {
		float groove = smoothstep( -0.05, 0.85, vFold ) * uGrooves;
		float crown = smoothstep( 0.0, 0.9, - vFold ) * uGrooves;
		vec3 skin = mix( tissue, tissue * tissue * 0.25, groove );
		skin = mix( skin, mix( tissue, vec3( 1.0 ), 0.12 ), 0.6 * crown );
		vec3 falls = mix( GROUND, SKY, 0.5 + 0.5 * n.y );
		float key = max( dot( n, KEY ), 0.0 );
		float back = max( dot( n, BACK ), 0.0 );
		falls += KEY_LIGHT * key + BACK_LIGHT * back + LOW_LIGHT * max( dot( n, LOW ), 0.0 );
		light = skin * falls * PER_PI;
		float keyGloss = gloss( max( dot( n, normalize( v + KEY ) ), 0.0 ), key, nv, 0.047 );
		float backGloss = gloss( max( dot( n, normalize( v + BACK ) ), 0.0 ), back, nv, 0.041 );
		light += uSheen * ( KEY_LIGHT * keyGloss * 1.45 + BACK_LIGHT * backGloss * ( 1.0 + 6.0 * grazing ) );
		light += tissue * grazing * 0.4;
	}
	light += mix( tissue, vec3( 1.0 ), 0.3 ) * edge * 0.7;
	gl_FragColor = vec4( light, 1.0 );
}
`;

export function vivid(color: string): THREE.Color {
  const hsl = { h: 0, s: 0, l: 0 };
  const vividColor = new THREE.Color(color);
  vividColor.getHSL(hsl);
  return vividColor.setHSL(hsl.h, Math.min(1, hsl.s * 1.25), Math.min(hsl.l, 0.74) * 0.94);
}

export function tissueMaterial(uniforms: ITissueUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: TISSUE_VERTEX,
    fragmentShader: TISSUE_FRAGMENT,
    defines: { DISSOLVES: '' },
    side: THREE.DoubleSide,
    uniforms: { ...uniforms },
  });
}

export function setDissolves(material: THREE.ShaderMaterial, dissolves: boolean) {
  if ('DISSOLVES' in material.defines === dissolves) return;
  if (dissolves) material.defines.DISSOLVES = '';
  else delete material.defines.DISSOLVES;
  material.needsUpdate = true;
}

export function setXray(material: THREE.ShaderMaterial, isXray: boolean) {
  material.transparent = isXray;
  material.depthWrite = !isXray;
  material.blending = isXray ? THREE.CustomBlending : THREE.NoBlending;
  material.blendSrc = THREE.OneFactor;
  material.blendDst = THREE.OneFactor;
}

export interface IGlassUniforms extends ISharedUniforms {
  uHalf: IUniform<number>;
  uPale: IUniform<number>;
  uStrength: IUniform<number>;
}

export function glassMaterial(uniforms: IGlassUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: TISSUE_VERTEX,
    fragmentShader: /* glsl */ `
uniform float uCut;
uniform float uHalf;
uniform float uStrength;
uniform float uPale;
uniform vec3 uLow;
uniform vec3 uHigh;
varying float vFold;
varying vec3 vBrain;
varying vec3 vSide;
varying vec3 vAt;
void main() {
	float facing = clamp( dot( normalize( vSide ), normalize( - vAt ) ), 0.0, 1.0 );
	float rim = pow( 1.0 - facing, 2.6 );
	float groove = smoothstep( 0.1, 0.95, vFold );
	float light = 0.035 + 0.85 * rim + 0.16 * groove * ( 0.35 + facing );
	light *= mix( 1.0, smoothstep( uCut - 0.02, uCut + 0.05, vBrain.x ), uHalf );
	vec3 color = mix( uLow, uHigh, smoothstep( -0.6, 0.7, vBrain.y ) );
	color = mix( color, vec3( 0.34, 0.33, 0.35 ), uPale );
	gl_FragColor = vec4( color * light * uStrength, light * uStrength );
}
`,
    blending: THREE.NoBlending,
    uniforms: {
      ...uniforms,
      uLow: { value: new THREE.Color('#2f6bff') },
      uHigh: { value: new THREE.Color('#9fe3ff') },
    },
  });
}

export function idMaterial(shared: ISharedUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
varying vec3 vBrain;
void main() {
	vBrain = position;
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,
    fragmentShader: /* glsl */ `
uniform vec4 uId;
${DISSOLVE_GLSL}
void main() {
	dissolveEdge();
	gl_FragColor = uId;
}`,
    defines: { DISSOLVES: '' },
    side: THREE.DoubleSide,
    blending: THREE.NoBlending,
    uniforms: {
      ...shared,
      uId: { value: new THREE.Vector4() },
      uOpens: { value: 0 },
      uReveal: { value: 1 },
    },
  });
}
