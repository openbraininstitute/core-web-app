import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

import { CALM } from '@/features/brain-atlas-viewer/constants';

import type { ISharedUniforms } from '@/features/brain-atlas-viewer/engine/materials';
import type { ICellVolume } from '@/features/brain-atlas-viewer/types';

const STILL_STEPS = 110;
const MOVING_STEPS = 40;

const FRAGMENT = /* glsl */ `
precision highp sampler3D;
uniform sampler3D uCells;
uniform sampler2D uDepth;
uniform vec3 uMin;
uniform vec3 uMax;
uniform vec3 uVoxel;
uniform vec3 uEye;
uniform vec3 uLight;
uniform mat4 uToWorld;
uniform float uCut;
uniform float uGlow;
uniform float uDensity;
uniform float uSteps;
uniform float uCalm;
varying vec2 vUv;

vec3 worldAt( vec2 uv, float depth ) {
	vec4 at = uToWorld * vec4( vec3( uv, depth ) * 2.0 - 1.0, 1.0 );
	return at.xyz / at.w;
}
float jitter( vec2 p ) {
	return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) );
}
vec3 calm( vec3 color ) {
	float high = max( color.r, max( color.g, color.b ) ), low = min( color.r, min( color.g, color.b ) );
	float chroma = high - low, lightness = 0.5 * ( high + low );
	if ( chroma < 0.004 ) return color;
	float hue = high == color.r ? mod( ( color.g - color.b ) / chroma, 6.0 )
		: high == color.g ? ( color.b - color.r ) / chroma + 2.0 : ( color.r - color.g ) / chroma + 4.0;
	float saturation = ${CALM.saturation} * min( 1.0, chroma / max( 1.0 - abs( 2.0 * lightness - 1.0 ), 0.001 ) / ${CALM.pale} );
	float at = ( ${CALM.hue.toFixed(1)} + hue / 6.0 * ${CALM.span.toFixed(1)} ) / 360.0;
	lightness = ${CALM.darkest} + ${CALM.lightness} * lightness + ${CALM.contrast} * sin( hue / 3.0 * 6.2831853 );
	vec3 pure = clamp( abs( mod( at * 6.0 + vec3( 0.0, 4.0, 2.0 ), 6.0 ) - 3.0 ) - 1.0, 0.0, 1.0 );
	return lightness + saturation * ( pure - 0.5 ) * ( 1.0 - abs( 2.0 * lightness - 1.0 ) );
}
void main() {
	vec3 far = worldAt( vUv, 1.0 );
	vec3 ray = normalize( far - uEye );
	vec3 low = uMin;
	low.x = max( low.x, uCut );
	vec3 a = ( low - uEye ) / ray, b = ( uMax - uEye ) / ray;
	vec3 near3 = min( a, b ), far3 = max( a, b );
	float start = max( 0.0, max( near3.x, max( near3.y, near3.z ) ) );
	float end = min( far3.x, min( far3.y, far3.z ) );
	float depth = texture2D( uDepth, vUv ).r;
	if ( depth < 1.0 ) end = min( end, distance( worldAt( vUv, depth ), uEye ) );
	gl_FragColor = vec4( 0.0 );
	if ( end <= start || low.x >= uMax.x ) return;

	vec3 size = uMax - uMin;
	float reach = length( size );
	float stride = reach / uSteps;
	float at = start + stride * jitter( gl_FragCoord.xy );
	vec3 light = vec3( 0.0 );
	float through = 1.0;
	for ( int i = 0; i < 160; i ++ ) {
		if ( at >= end || through < 0.015 ) break;
		vec3 uvw = ( uEye + ray * at - uMin ) / size;
		vec4 cell = texture( uCells, uvw );
		if ( cell.a > 0.02 ) {
			float toLight = texture( uCells, uvw + uLight * uVoxel * 2.5 ).a;
			float lit = 0.55 + 2.4 * clamp( cell.a - toLight + 0.28, 0.0, 1.0 );
			float opacity = 1.0 - exp( - cell.a * sqrt( cell.a ) * uDensity * stride );
			vec3 color = pow( uCalm > 0.5 ? calm( cell.rgb ) : cell.rgb, vec3( 2.2 ) );
			color = mix( vec3( dot( color, vec3( 0.2126, 0.7152, 0.0722 ) ) ), color, 1.35 );
			color /= 0.35 + 1.3 * dot( max( color, 0.0 ), vec3( 0.2126, 0.7152, 0.0722 ) );
			light += through * opacity * max( color, 0.0 ) * lit * uGlow;
			through *= 1.0 - opacity;
		}
		at += stride;
	}
	gl_FragColor = vec4( light, 1.0 - through );
}
`;

export class CellLight {
  private texture: THREE.Data3DTexture | null = null;

  private quad: FullScreenQuad;

  private material: THREE.ShaderMaterial;

  private radius = 1;

  constructor(shared: ISharedUniforms) {
    this.material = new THREE.ShaderMaterial({
      vertexShader:
        'varying vec2 vUv;\nvoid main() {\n\tvUv = uv;\n\tgl_Position = vec4( position.xy, 0.0, 1.0 );\n}',
      fragmentShader: FRAGMENT,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
      uniforms: {
        uCut: shared.uCut,
        uCells: { value: null },
        uDepth: { value: null },
        uMin: { value: new THREE.Vector3() },
        uMax: { value: new THREE.Vector3() },
        uVoxel: { value: new THREE.Vector3() },
        uEye: { value: new THREE.Vector3() },
        uLight: { value: new THREE.Vector3() },
        uToWorld: { value: new THREE.Matrix4() },
        uGlow: { value: 0 },
        uDensity: { value: 1 },
        uSteps: { value: STILL_STEPS },
        uCalm: { value: 0 },
      },
    });
    this.quad = new FullScreenQuad(this.material);
  }

  get on(): boolean {
    return this.texture !== null && this.material.uniforms.uGlow.value > 0;
  }

  set glow(value: number) {
    this.material.uniforms.uGlow.value = value;
  }

  set isCalm(value: boolean) {
    this.material.uniforms.uCalm.value = value ? 1 : 0;
  }

  setCells(volume: ICellVolume | null) {
    this.texture?.dispose();
    this.texture = null;
    if (volume) {
      const texture = new THREE.Data3DTexture(
        volume.data as Uint8Array<ArrayBuffer>,
        ...volume.size
      );
      texture.format = THREE.RGBAFormat;
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.needsUpdate = true;
      this.texture = texture;
      const { uniforms } = this.material;
      uniforms.uMin.value.set(...volume.min);
      uniforms.uMax.value.set(...volume.max);
      uniforms.uVoxel.value.set(1 / volume.size[0], 1 / volume.size[1], 1 / volume.size[2]);
      this.radius = 0.5 * uniforms.uMax.value.distanceTo(uniforms.uMin.value as THREE.Vector3) || 1;
    }
    this.material.uniforms.uCells.value = this.texture;
  }

  render(
    renderer: THREE.WebGLRenderer,
    camera: THREE.Camera,
    depth: THREE.DepthTexture | null,
    target: THREE.WebGLRenderTarget,
    moving: boolean
  ) {
    const { uniforms } = this.material;
    uniforms.uToWorld.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    uniforms.uEye.value.setFromMatrixPosition(camera.matrixWorld);
    uniforms.uLight.value.set(-0.45, 0.8, 0.5).transformDirection(camera.matrixWorld);
    uniforms.uSteps.value = moving ? MOVING_STEPS : STILL_STEPS;
    uniforms.uDensity.value = 9 / this.radius;
    uniforms.uDepth.value = depth;
    renderer.setRenderTarget(target);
    this.quad.render(renderer);
  }

  dispose() {
    this.texture?.dispose();
    this.material.dispose();
    this.quad.dispose();
  }
}
