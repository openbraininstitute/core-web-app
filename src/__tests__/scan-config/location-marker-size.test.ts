import { readFileSync } from 'node:fs';

import * as THREE from 'three';
import { describe, expect, it } from 'vitest';

import {
  MARKER_BASE_PX,
  MARKER_FLOOR_PX,
  MARKER_SECTION_MOST,
  MARKER_SECTION_SHARE,
  markerLimits,
  markerRadiusPx,
} from '@/features/circuit-viewer/morphologies/engine/electrodes';
import { DotUniforms } from '@/features/circuit-viewer/morphologies/engine/webgpu/gpu-uniforms';
import {
  DEFAULT_MORPHOLOGY_LOCATION_SIZE,
  MORPHOLOGY_LOCATION_SIZE_SCALE,
  normalizeMorphologyLocationSize,
  resolveViewerConfigDefaults,
} from '@/features/scan-config/components/color-by/use-viewer-config';

const ENGINE = 'src/features/circuit-viewer/morphologies/engine';
const markerVertexSource = () => readFileSync(`${ENGINE}/electrodes.ts`, 'utf8');
const dotsGpuSource = () => readFileSync(`${ENGINE}/webgpu/dots-gpu.ts`, 'utf8');
describe('the location marker size', () => {
  it('is Medium by default', () => {
    expect(DEFAULT_MORPHOLOGY_LOCATION_SIZE).toBe('medium');
    expect(resolveViewerConfigDefaults().morphologyLocationSize).toBe('medium');
  });
  it('draws Medium at the automatic sizes the old default of 2 µm gave', () => {
    // The old setting scaled them by sqrt(radius / 2), so 2 µm was a factor of 1.
    expect(MORPHOLOGY_LOCATION_SIZE_SCALE.medium).toBe(Math.sqrt(2 / 2));
    expect(markerLimits(MORPHOLOGY_LOCATION_SIZE_SCALE.medium)).toEqual({
      basePx: MARKER_BASE_PX,
      floorPx: MARKER_FLOOR_PX,
      sectionShare: MARKER_SECTION_SHARE,
    });
  });
  it('draws Small and Large by the same factor on every limit, the floor included', () => {
    const { small, medium, large } = MORPHOLOGY_LOCATION_SIZE_SCALE;
    expect([small, medium, large]).toEqual([0.6, 1, 1.6]);
    for (const [k, name] of [
      [small, 'small'],
      [large, 'large'],
    ] as const) {
      const got = markerLimits(k);
      expect(got.basePx, name).toBeCloseTo(MARKER_BASE_PX * k);
      expect(got.sectionShare, name).toBeCloseTo(MARKER_SECTION_SHARE * k);
      expect(got.floorPx, name).toBeCloseTo(MARKER_FLOOR_PX * k);
    }
  });
  it('is Medium for a scale that is not a positive number', () => {
    for (const scale of [0, -1, Number.NaN, Number.POSITIVE_INFINITY])
      expect(markerLimits(scale).basePx).toBe(MARKER_BASE_PX);
  });
  it('keeps a saved size', () => {
    for (const size of ['small', 'medium', 'large'] as const)
      expect(normalizeMorphologyLocationSize(size)).toBe(size);
  });
  it('maps an old saved radius in µm to the nearest size', () => {
    expect(normalizeMorphologyLocationSize(0.25)).toBe('small');
    expect(normalizeMorphologyLocationSize(0.5)).toBe('small');
    expect(normalizeMorphologyLocationSize(1.2)).toBe('small');
    expect(normalizeMorphologyLocationSize(1.3)).toBe('medium');
    expect(normalizeMorphologyLocationSize(2)).toBe('medium');
    // Out of the old range: clamped to it, as it was.
    expect(normalizeMorphologyLocationSize(0)).toBe('small');
    expect(normalizeMorphologyLocationSize(30)).toBe('medium');
  });
  it('falls back to Medium for what is not a size or a radius', () => {
    for (const value of ['huge', '', null, undefined, Number.NaN, Number.POSITIVE_INFINITY, {}, []])
      expect(normalizeMorphologyLocationSize(value)).toBe('medium');
  });
});

// The look scales a marker comes with (see use-location-selection): idle 1, emphasised 2.4 when sparse and 1.3 when
// dense, muted 0.85. The section radius on screen is 0 on the soma and at whole-cell zoom, and large zoomed in.
const STATES = { idle: 1, emphasizedSparse: 2.4, emphasizedDense: 1.3, muted: 0.85 };
const REGIMES = { wholeCell: 0, zoomedThin: 6, zoomedTrunk: 30 };
describe('the marker size on screen', () => {
  const { small, medium, large } = MORPHOLOGY_LOCATION_SIZE_SCALE;
  for (const [state, look] of Object.entries(STATES)) {
    for (const [regime, sectionPx] of Object.entries(REGIMES)) {
      it(`is Small < Medium < Large by the factors, ${state}, ${regime}`, () => {
        const s = markerRadiusPx(small, look, sectionPx);
        const m = markerRadiusPx(medium, look, sectionPx);
        const l = markerRadiusPx(large, look, sectionPx);
        expect(s).toBeLessThan(m);
        expect(m).toBeLessThan(l);
        expect(s / m).toBeCloseTo(small);
        expect(l / m).toBeCloseTo(large);
      });
    }
  }
  it('keeps the relative emphasis of the strategy in focus at every size', () => {
    for (const k of [small, medium, large])
      for (const sectionPx of Object.values(REGIMES))
        expect(markerRadiusPx(k, STATES.emphasizedSparse, sectionPx)).toBeGreaterThan(
          markerRadiusPx(k, STATES.muted, sectionPx)
        );
  });
  it('is the same as before at Medium', () => {
    expect(markerRadiusPx(medium, 1, 0)).toBe(MARKER_BASE_PX);
    expect(markerRadiusPx(medium, 2.4, 30)).toBeCloseTo(MARKER_SECTION_MOST * 30);
    expect(markerRadiusPx(medium, 0.85, 30)).toBeCloseTo(0.6 * 0.85 * 30);
  });
  it('is the same factor in both shaders’ formulas and the WebGPU uniforms', () => {
    // The WebGL and WGSL vertex shaders must scale the share and then cap the look scale, not cap the size.
    expect(markerVertexSource()).toContain('uSectionShare * min( aLook.a,');
    expect(dotsGpuSource()).toContain('sectionShare * min(look.a,');
    const from = {
      uViewport: { value: new THREE.Vector4() },
      uRadius: { value: 1 },
      uMinRadius: { value: markerLimits(large).floorPx },
      uMarkerPx: { value: markerLimits(large).basePx },
      uSectionShare: { value: markerLimits(large).sectionShare },
      uFade: { value: new THREE.Vector4() },
      uHalo: { value: 0 },
    };
    const gpu = new DotUniforms(from as never);
    gpu.sync();
    expect(gpu.markerPx.value).toBeCloseTo(MARKER_BASE_PX * large);
    expect(gpu.sectionShare.value).toBeCloseTo(MARKER_SECTION_SHARE * large);
    expect(gpu.minRadius.value).toBeCloseTo(MARKER_FLOOR_PX * large);
  });
});
