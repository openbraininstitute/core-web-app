import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

import {
  DISSOLVE_GLSL,
  type ISharedUniforms,
  type ITissueUniforms,
} from '@/features/brain-atlas-viewer/engine/materials';

export interface IMarkedPart {
  mesh: THREE.Mesh;
  uniforms: Pick<ITissueUniforms, 'uOpens' | 'uReveal'>;
}

const LINE_PX = 2;

const COVER_VERTEX = /* glsl */ `
varying vec3 vBrain;
void main() {
	vBrain = position;
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`;

const COVER_FRAGMENT = /* glsl */ `
uniform sampler2D uDepth;
uniform vec2 uTexel;
uniform mat4 uLens;
${DISSOLVE_GLSL}
float awayAt( float depth ) {
	return uLens[ 3 ][ 2 ] / ( 2.0 * depth - 1.0 + uLens[ 2 ][ 2 ] );
}
void main() {
	dissolveEdge();
	float front = texture2D( uDepth, gl_FragCoord.xy * uTexel ).r;
	gl_FragColor = vec4( 1.0, step( awayAt( gl_FragCoord.z ), awayAt( front ) + 0.004 ), 0.0, 1.0 );
}`;

const MARK_FRAGMENT = /* glsl */ `
uniform sampler2D tCover;
uniform vec2 uTexel;
uniform float uLine;
uniform float uVeiled;
uniform float uStrength;
uniform vec3 uColor;
varying vec2 vUv;
void main() {
	vec2 cover = texture2D( tCover, vUv ).rg;
	float around = 0.0;
	for ( int i = 0; i < 12; i ++ ) {
		float turn = float( i ) * 0.5235988;
		around += texture2D( tCover, vUv + vec2( cos( turn ), sin( turn ) ) * uLine * uTexel ).r;
	}
	around /= 12.0;
	float line = cover.r * ( 1.0 - smoothstep( 0.55, 0.95, around ) );
	float hidden = cover.r * max( 1.0 - cover.g, 0.7 * uVeiled );
	vec3 color = mix( uColor, vec3( 1.0 ), 0.75 * line );
	gl_FragColor = vec4( color, max( 0.95 * line, 0.45 * hidden ) * uStrength );
	#include <colorspace_fragment>
}`;

export class RegionMark {
  private scene = new THREE.Scene();

  private target = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, samples: 4 });

  private cover: THREE.ShaderMaterial;

  private material = new THREE.ShaderMaterial({
    vertexShader:
      'varying vec2 vUv;\nvoid main() {\n\tvUv = uv;\n\tgl_Position = vec4( position.xy, 0.0, 1.0 );\n}',
    fragmentShader: MARK_FRAGMENT,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    uniforms: {
      tCover: { value: this.target.texture },
      uTexel: { value: new THREE.Vector2() },
      uLine: { value: LINE_PX },
      uVeiled: { value: 0 },
      uStrength: { value: 0 },
      uColor: { value: new THREE.Color() },
    },
  });

  private quad = new FullScreenQuad(this.material);

  private marked: { from: THREE.Mesh; copy: THREE.Mesh }[] = [];

  constructor({ uCut }: ISharedUniforms) {
    this.cover = new THREE.ShaderMaterial({
      vertexShader: COVER_VERTEX,
      fragmentShader: COVER_FRAGMENT,
      defines: { DISSOLVES: '' },
      side: THREE.DoubleSide,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      blending: THREE.CustomBlending,
      blendEquation: THREE.MaxEquation,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      uniforms: {
        uCut,
        uOpens: { value: 0 },
        uReveal: { value: 1 },
        uDepth: { value: null },
        uLens: { value: new THREE.Matrix4() },
        uTexel: { value: new THREE.Vector2() },
      },
    });
  }

  private get look() {
    return this.material.uniforms;
  }

  get on(): boolean {
    return this.marked.length > 0 && this.look.uStrength.value > 0;
  }

  set strength(value: number) {
    this.look.uStrength.value = value;
  }

  setParts(parts: IMarkedPart[], color?: THREE.Color) {
    this.scene.clear();
    if (color) this.look.uColor.value.copy(color);
    this.marked = parts.map(({ mesh, uniforms }) => {
      const copy = new THREE.Mesh(mesh.geometry, this.cover);
      copy.onBeforeRender = () => {
        this.cover.uniforms.uOpens.value = uniforms.uOpens.value;
        this.cover.uniforms.uReveal.value = uniforms.uReveal.value;
        this.cover.uniformsNeedUpdate = true;
      };
      this.scene.add(copy);
      return { from: mesh, copy };
    });
  }

  render({
    renderer,
    camera,
    scene,
    ratio,
    isVeiled,
  }: {
    renderer: THREE.WebGLRenderer;
    camera: THREE.Camera;
    scene: THREE.WebGLRenderTarget;
    ratio: number;
    isVeiled: boolean;
  }) {
    const { width, height } = scene;
    this.target.setSize(width, height);
    for (const { from, copy } of this.marked) copy.position.copy(from.position);
    this.cover.uniforms.uDepth.value = scene.depthTexture;
    this.cover.uniforms.uLens.value.copy(camera.projectionMatrix);
    this.cover.uniforms.uTexel.value.set(1 / width, 1 / height);
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(this.scene, camera);

    this.look.uTexel.value.set(1 / width, 1 / height);
    this.look.uLine.value = LINE_PX * ratio;
    this.look.uVeiled.value = isVeiled ? 1 : 0;
    const { autoClear } = renderer;
    renderer.autoClear = false;
    renderer.setRenderTarget(null);
    this.quad.render(renderer);
    renderer.autoClear = autoClear;
  }

  dispose() {
    this.target.dispose();
    this.cover.dispose();
    this.material.dispose();
    this.quad.dispose();
  }
}
