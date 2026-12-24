import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

import type { CellLight } from '@/features/brain-atlas-viewer/engine/cell-light';
import type { RegionMark } from '@/features/brain-atlas-viewer/engine/region-mark';

const GLOW_LEVELS = 4;
const FROST_LEVELS = 6;
const GLOW_SCALE = 0.25;

interface IQuality {
  samples: number;
  glass: number;
  cells: number;
}

const STILL: IQuality = { samples: 4, glass: 1, cells: 0.5 };
const MOVING: IQuality = { samples: 2, glass: 1, cells: 0.3 };

interface IStageUniforms {
  uBackdrop: { value: THREE.Color };
  uSpread: { value: THREE.Vector2 };
  uInk: { value: number };
  uGlow: { value: number };
  uFrost: { value: number };
  uXray: { value: number };
}

interface IStageContent {
  anatomy: THREE.Scene;
  glass: THREE.Scene;
  camera: THREE.Camera;
  cells: CellLight;
  mark: RegionMark;
  moving: boolean;
}

const QUAD_VERTEX =
  'varying vec2 vUv;\nvoid main() {\n\tvUv = uv;\n\tgl_Position = vec4( position.xy, 0.0, 1.0 );\n}';

const COMPOSE_GLSL = /* glsl */ `
uniform sampler2D tScene;
uniform sampler2D tGlass;
uniform sampler2D tCells;
uniform vec2 uCellTexel;
uniform float uCellsOn;
uniform float uInk;
uniform float uFrost;
uniform float uXray;
varying vec2 vUv;
vec4 cellsAt( vec2 uv ) {
	if ( uCellsOn < 0.5 ) return vec4( 0.0 );
	vec4 light = 0.36 * texture2D( tCells, uv );
	light += 0.16 * texture2D( tCells, uv + uCellTexel * vec2( 1.0, 0.0 ) );
	light += 0.16 * texture2D( tCells, uv - uCellTexel * vec2( 1.0, 0.0 ) );
	light += 0.16 * texture2D( tCells, uv + uCellTexel * vec2( 0.0, 1.0 ) );
	light += 0.16 * texture2D( tCells, uv - uCellTexel * vec2( 0.0, 1.0 ) );
	return light;
}
vec4 bodyAt( vec2 uv ) {
	vec4 scene = texture2D( tScene, uv );
	vec4 cells = cellsAt( uv );
	float dense = mix( cells.a, 1.0 - pow( 1.0 - cells.a, 1.8 ), uFrost );
	cells = vec4( cells.rgb * dense / max( cells.a, 0.001 ) * mix( 1.0, 0.5, uFrost ), dense );
	return vec4( scene.rgb * ( 1.0 - cells.a ) + cells.rgb, 1.0 - ( 1.0 - scene.a ) * ( 1.0 - cells.a ) );
}
vec3 compose( vec2 uv, vec3 backdrop ) {
	vec4 body = bodyAt( uv );
	vec4 glass = texture2D( tGlass, uv );
	vec3 color = backdrop * ( 1.0 - body.a ) + body.rgb;
	return mix( color + glass.rgb, color * ( 1.0 - 0.75 * clamp( glass.a, 0.0, 1.0 ) ), uInk );
}
`;

const BRIGHT = /* glsl */ `
${COMPOSE_GLSL}
void main() {
	if ( uFrost > 0.5 ) {
		vec4 body = bodyAt( vUv );
		gl_FragColor = vec4( min( body.rgb, vec3( 1.0 ) ), max( body.a, 0.35 * min( texture2D( tGlass, vUv ).a, 1.0 ) ) );
		return;
	}
	vec3 color = compose( vUv, vec3( 0.0 ) );
	float level = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) );
	gl_FragColor = vec4( color * smoothstep( 0.72, 1.3, level ), 1.0 );
}`;

const SHRINK = /* glsl */ `
uniform sampler2D tFrom;
uniform vec2 uTexel;
varying vec2 vUv;
void main() {
	vec4 sum = 4.0 * texture2D( tFrom, vUv );
	sum += texture2D( tFrom, vUv + uTexel * vec2( 1.0, 1.0 ) );
	sum += texture2D( tFrom, vUv + uTexel * vec2( -1.0, 1.0 ) );
	sum += texture2D( tFrom, vUv + uTexel * vec2( 1.0, -1.0 ) );
	sum += texture2D( tFrom, vUv + uTexel * vec2( -1.0, -1.0 ) );
	gl_FragColor = sum / 8.0;
}`;

const SPREAD = /* glsl */ `
uniform sampler2D tFrom;
uniform vec2 uTexel;
varying vec2 vUv;
void main() {
	vec4 sum = 2.0 * texture2D( tFrom, vUv + uTexel * vec2( 0.7, 0.7 ) );
	sum += 2.0 * texture2D( tFrom, vUv + uTexel * vec2( -0.7, 0.7 ) );
	sum += 2.0 * texture2D( tFrom, vUv + uTexel * vec2( 0.7, -0.7 ) );
	sum += 2.0 * texture2D( tFrom, vUv + uTexel * vec2( -0.7, -0.7 ) );
	sum += texture2D( tFrom, vUv + uTexel * vec2( 1.4, 0.0 ) );
	sum += texture2D( tFrom, vUv - uTexel * vec2( 1.4, 0.0 ) );
	sum += texture2D( tFrom, vUv + uTexel * vec2( 0.0, 1.4 ) );
	sum += texture2D( tFrom, vUv - uTexel * vec2( 0.0, 1.4 ) );
	gl_FragColor = sum / 12.0;
}`;

const FINISH = /* glsl */ `
uniform sampler2D tGlow;
uniform vec3 uBackdrop;
uniform vec2 uSpread;
uniform float uGlow;
${COMPOSE_GLSL}
vec3 frostedPane() {
	vec2 at = vUv * 2.0 - 1.0;
	vec4 through = texture2D( tGlow, vUv );
	vec4 below = texture2D( tGlow, vUv + vec2( 0.0, 0.07 ) );
	vec3 hue = through.rgb / max( max( through.r, max( through.g, through.b ) ), 0.001 );
	float lamp = smoothstep( 1.9, 0.0, length( at - vec2( -0.45, 0.7 ) ) );
	vec3 pane = uBackdrop * mix( 0.955, 1.02, lamp );
	pane *= mix( vec3( 1.0 ), hue, 0.34 * smoothstep( 0.0, 0.9, through.a ) );
	pane *= 1.0 - 0.13 * smoothstep( 0.1, 1.0, below.a );
	return pane;
}
vec3 frosted( vec3 lit, float cover ) {
	vec3 pane = frostedPane();
	float shell = clamp( texture2D( tGlass, vUv ).a, 0.0, 1.0 );
	if ( uXray > 0.5 ) {
		float dense = max( lit.r, max( lit.g, lit.b ) );
		pane *= mix( vec3( 1.0 ), 0.82 * lit / max( dense, 0.001 ), 1.0 - exp( - 2.4 * dense ) );
	} else {
		pane = pane * ( 1.0 - cover ) + lit;
	}
	return pane * mix( vec3( 1.0 ), vec3( 0.42, 0.53, 0.68 ), 0.8 * shell );
}
void main() {
	vec2 at = vUv * 2.0 - 1.0;
	float away = length( at * vec2( 0.85, 1.0 ) - vec2( 0.0, 0.05 ) );
	vec3 backdrop = uBackdrop * mix( uSpread.x, uSpread.y, smoothstep( 0.0, 1.35, away ) );
	gl_FragColor = vec4( compose( vUv, backdrop ) + uGlow * texture2D( tGlow, vUv ).rgb, 1.0 );
	vec3 plain = min( gl_FragColor.rgb, vec3( 1.0 ) );
	#include <tonemapping_fragment>
	gl_FragColor.rgb = mix( gl_FragColor.rgb, plain, uInk );
	if ( uFrost > 0.0 ) {
		vec3 dark = gl_FragColor.rgb;
		vec4 body = bodyAt( vUv );
		gl_FragColor.rgb = body.rgb;
		#include <tonemapping_fragment>
		gl_FragColor.rgb = mix( dark, frosted( gl_FragColor.rgb, body.a ), uFrost );
	}
	#include <colorspace_fragment>
	float grain = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
	gl_FragColor.rgb += ( grain - 0.5 ) / 255.0;
}`;

const textureSlot = (): THREE.IUniform<THREE.Texture | null> => ({ value: null });

function pass(
  fragmentShader: string,
  uniforms: Record<string, { value: unknown }>,
  blend: THREE.ShaderMaterialParameters = { blending: THREE.NoBlending }
) {
  return new FullScreenQuad(
    new THREE.ShaderMaterial({
      vertexShader: QUAD_VERTEX,
      fragmentShader,
      uniforms,
      depthTest: false,
      depthWrite: false,
      ...blend,
    })
  );
}

class Targets {
  readonly scene: THREE.WebGLRenderTarget;

  readonly glass: THREE.WebGLRenderTarget;

  readonly cells: THREE.WebGLRenderTarget;

  readonly glow: THREE.WebGLRenderTarget[];

  private size = '';

  constructor(private readonly quality: IQuality) {
    const half = { type: THREE.HalfFloatType };
    this.scene = new THREE.WebGLRenderTarget(1, 1, {
      ...half,
      samples: quality.samples,
      depthTexture: new THREE.DepthTexture(1, 1),
    });
    this.glass = new THREE.WebGLRenderTarget(1, 1, half);
    this.cells = new THREE.WebGLRenderTarget(1, 1, { ...half, depthBuffer: false });
    this.glow = Array.from(
      { length: FROST_LEVELS },
      () => new THREE.WebGLRenderTarget(1, 1, { ...half, depthBuffer: false })
    );
  }

  fit(width: number, height: number, ratio: number) {
    const size = `${width}:${height}:${ratio}`;
    if (size === this.size) return;
    this.size = size;
    const resize = (target: THREE.WebGLRenderTarget, scale: number) =>
      target.setSize(
        Math.max(1, Math.round(width * ratio * scale)),
        Math.max(1, Math.round(height * ratio * scale))
      );
    resize(this.scene, 1);
    resize(this.glass, this.quality.glass);
    resize(this.cells, this.quality.cells);
    this.glow.forEach((target, level) => {
      resize(target, GLOW_SCALE / 2 ** level);
    });
  }

  dispose() {
    this.scene.depthTexture?.dispose();
    for (const target of [this.scene, this.glass, this.cells, ...this.glow]) target.dispose();
  }
}

export class Stage {
  readonly uniforms: IStageUniforms = {
    uBackdrop: { value: new THREE.Color() },
    uSpread: { value: new THREE.Vector2(1, 1) },
    uInk: { value: 0 },
    uGlow: { value: 0 },
    uFrost: { value: 0 },
    uXray: { value: 0 },
  };

  private targets = { still: new Targets(STILL), moving: new Targets(MOVING) };

  private sources = {
    tScene: textureSlot(),
    tGlass: textureSlot(),
    tCells: textureSlot(),
    tGlow: textureSlot(),
    uCellTexel: { value: new THREE.Vector2() },
    uCellsOn: { value: 0 },
  };

  private step = {
    tFrom: textureSlot(),
    uTexel: { value: new THREE.Vector2() },
  };

  private quads = {
    bright: pass(BRIGHT, { ...this.sources, ...this.uniforms }),
    shrink: pass(SHRINK, this.step),
    spread: pass(SPREAD, this.step, {
      blending: THREE.AdditiveBlending,
      transparent: true,
      premultipliedAlpha: true,
    }),
    finish: pass(FINISH, { ...this.sources, ...this.uniforms }),
  };

  private size = { width: 1, height: 1 };

  constructor(private readonly renderer: THREE.WebGLRenderer) {}

  setSize(width: number, height: number) {
    this.size = { width, height };
  }

  draw({ anatomy, glass, camera, cells, mark, moving }: IStageContent, ratio: number) {
    const { renderer, sources } = this;
    const targets = moving ? this.targets.moving : this.targets.still;
    targets.fit(this.size.width, this.size.height, ratio);

    this.into(targets.scene);
    renderer.render(anatomy, camera);
    this.into(targets.glass);
    renderer.render(glass, camera);
    if (cells.on) cells.render(renderer, camera, targets.scene.depthTexture, targets.cells, moving);

    sources.tScene.value = targets.scene.texture;
    sources.tGlass.value = targets.glass.texture;
    sources.tCells.value = targets.cells.texture;
    sources.uCellTexel.value.set(1 / targets.cells.width, 1 / targets.cells.height);
    sources.uCellsOn.value = cells.on ? 1 : 0;
    const isFrosted = this.uniforms.uFrost.value > 0.5;
    if (isFrosted) this.glow(targets.glow, true);
    else if (this.uniforms.uGlow.value > 0) this.glow(targets.glow.slice(0, GLOW_LEVELS), false);
    sources.tGlow.value = targets.glow[0].texture;
    this.paint(this.quads.finish, null);
    if (mark.on) mark.render({ renderer, camera, scene: targets.scene, ratio, isVeiled: cells.on });
  }

  dispose() {
    this.targets.still.dispose();
    this.targets.moving.dispose();
    for (const quad of Object.values(this.quads)) {
      quad.material.dispose();
      quad.dispose();
    }
  }

  private into(target: THREE.WebGLRenderTarget) {
    this.renderer.setRenderTarget(target);
    this.renderer.clear();
  }

  private paint(quad: FullScreenQuad, target: THREE.WebGLRenderTarget | null) {
    this.renderer.setRenderTarget(target);
    quad.render(this.renderer);
  }

  private glow(levels: THREE.WebGLRenderTarget[], keepsWidestOnly: boolean) {
    const { renderer, step } = this;
    this.paint(this.quads.bright, levels[0]);
    const from = (target: THREE.WebGLRenderTarget) => {
      step.tFrom.value = target.texture;
      step.uTexel.value.set(1 / target.width, 1 / target.height);
    };
    for (let level = 1; level < levels.length; level += 1) {
      from(levels[level - 1]);
      this.paint(this.quads.shrink, levels[level]);
    }
    const { autoClear } = renderer;
    renderer.autoClear = keepsWidestOnly;
    for (let level = levels.length - 1; level > 0; level -= 1) {
      from(levels[level]);
      this.paint(this.quads.spread, levels[level - 1]);
    }
    renderer.autoClear = autoClear;
  }
}
