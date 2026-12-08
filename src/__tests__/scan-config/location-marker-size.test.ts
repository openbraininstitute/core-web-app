import { readFileSync } from 'node:fs';

import * as THREE from 'three';
import { describe, expect, it } from 'vitest';

import {
  MARKER_BASE_PX,
  MARKER_BLEND,
  MARKER_CAP_SHARPNESS,
  MARKER_FLOOR_PX,
  MARKER_SECTION_CAP_PX,
  MARKER_SECTION_LOOK_MAX,
  MARKER_SECTION_POWER,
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
  it('draws Small at the automatic sizes the old default of 2 µm gave, and Medium one step above', () => {
    // The old setting scaled them by sqrt(radius / 2), so 2 µm was a factor of 1; that is Small now (Follow-up 32).
    expect(MORPHOLOGY_LOCATION_SIZE_SCALE.small).toBe(Math.sqrt(2 / 2));
    expect(MORPHOLOGY_LOCATION_SIZE_SCALE.medium).toBe(1.6);
    expect(markerLimits(MORPHOLOGY_LOCATION_SIZE_SCALE.small)).toEqual({
      basePx: MARKER_BASE_PX,
      floorPx: MARKER_FLOOR_PX,
      sectionShare: MARKER_SECTION_SHARE,
    });
  });
  it('draws Small and Large by the factor on the pixel sizes and the floor, and compresses the section share above Medium', () => {
    const { small, medium, large } = MORPHOLOGY_LOCATION_SIZE_SCALE;
    expect([small, medium, large]).toEqual([1, 1.6, 2.4]);
    for (const [k, name] of [
      [small, 'small'],
      [large, 'large'],
    ] as const) {
      const got = markerLimits(k);
      expect(got.basePx, name).toBeCloseTo(MARKER_BASE_PX * k);
      expect(got.floorPx, name).toBeCloseTo(MARKER_FLOOR_PX * k);
    }
    expect(markerLimits(small).sectionShare).toBeCloseTo(MARKER_SECTION_SHARE * small);
    expect(markerLimits(large).sectionShare).toBeCloseTo(MARKER_SECTION_SHARE * Math.sqrt(large));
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
    expect(normalizeMorphologyLocationSize(1.6)).toBe('small');
    expect(normalizeMorphologyLocationSize(1.7)).toBe('medium');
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
// dense, muted 0.85. The section radius on screen: a dendrite's at whole-cell zoom, and progressively closer.
const STATES = { idle: 1, emphasizedSparse: 2.4, emphasizedDense: 1.3, muted: 0.85 };
const ZOOMS = [0.4, 1, 2, 4, 8, 16, 32];
// Whole-cell diameters in px (section radius at most 1 px), Small / Medium / Large, from Follow-up 32 (presets 1 / 1.6 / 2.4).
const WHOLE_CELL_DIAMETER: Record<string, [number, number, number]> = {
  idle: [2.5, 4, 6],
  emphasizedSparse: [6, 9.6, 14.4],
  emphasizedDense: [3.25, 5.2, 7.8],
  muted: [2.125, 3.4, 5.1],
};
describe('the marker size on screen', () => {
  const { small, medium, large } = MORPHOLOGY_LOCATION_SIZE_SCALE;
  const sizes = [small, medium, large];
  const diameter = (k: number, look: number, sectionPx: number) =>
    2 * markerRadiusPx(k, look, sectionPx);
  it('keeps the whole-cell sizes exactly (section radius up to 1 px, and on the soma)', () => {
    for (const [state, look] of Object.entries(STATES))
      sizes.forEach((k, i) => {
        for (const sectionPx of [0, 0.4, 1])
          expect(diameter(k, look, sectionPx), `${state} ${sectionPx}`).toBeCloseTo(
            WHOLE_CELL_DIAMETER[state][i],
            1
          );
        expect(diameter(k, look, 0)).toBeCloseTo(WHOLE_CELL_DIAMETER[state][i], 10);
      });
  });
  it('is Small < Medium < Large at every zoom, in every state', () => {
    for (const look of Object.values(STATES))
      for (const sectionPx of ZOOMS) {
        const [s, m, l] = sizes.map((k) => markerRadiusPx(k, look, sectionPx));
        expect(s).toBeLessThan(m);
        expect(m).toBeLessThan(l);
      }
  });
  it('grows with the zoom and never steps', () => {
    for (const k of sizes)
      for (const look of Object.values(STATES)) {
        let previous = markerRadiusPx(k, look, 0);
        // Sections 0.1 px wider at a time up to 40 px: never smaller, and the step never over 0.1 px of radius.
        for (let sectionPx = 0.1; sectionPx <= 40; sectionPx += 0.1) {
          const radius = markerRadiusPx(k, look, sectionPx);
          expect(radius).toBeGreaterThanOrEqual(previous);
          expect(radius - previous).toBeLessThan(0.1);
          previous = radius;
        }
      }
  });
  it('shrinks relative to the dendrite as it is zoomed in', () => {
    for (const k of sizes)
      for (const look of Object.values(STATES)) {
        const ratios = ZOOMS.map((sectionPx) => markerRadiusPx(k, look, sectionPx) / sectionPx);
        for (let i = 1; i < ratios.length; i++) expect(ratios[i]).toBeLessThan(ratios[i - 1]);
      }
  });
  it('is smaller than the dendrite when the section is wider than 8 px, and well below it when close', () => {
    for (const k of sizes)
      for (const look of Object.values(STATES)) {
        for (const sectionPx of [8, 16, 32])
          expect(markerRadiusPx(k, look, sectionPx)).toBeLessThan(sectionPx);
        expect(markerRadiusPx(k, look, 16) / 16).toBeLessThan(0.8);
        expect(markerRadiusPx(k, look, 32) / 32).toBeLessThan(0.65);
      }
    // Small idle (the former Medium) is about a third of the dendrite close up, Medium well under half.
    expect(markerRadiusPx(small, 1, 16) / 16).toBeGreaterThan(0.25);
    expect(markerRadiusPx(small, 1, 16) / 16).toBeLessThan(0.4);
    expect(markerRadiusPx(medium, 1, 16) / 16).toBeLessThan(0.45);
  });
  it('keeps markers on very thin sections visible: the pixel term wins', () => {
    for (const k of sizes)
      for (const look of Object.values(STATES))
        expect(markerRadiusPx(k, look, 0.1)).toBeGreaterThanOrEqual(markerLimits(k).floorPx);
  });
  it('keeps emphasised > idle > muted at every size and zoom', () => {
    for (const k of sizes)
      for (const sectionPx of ZOOMS) {
        const emphasised = markerRadiusPx(k, STATES.emphasizedSparse, sectionPx);
        const idle = markerRadiusPx(k, STATES.idle, sectionPx);
        const muted = markerRadiusPx(k, STATES.muted, sectionPx);
        expect(emphasised).toBeGreaterThan(idle);
        expect(idle).toBeGreaterThan(muted);
      }
  });
  it('is the same factor in both shaders’ formulas and the WebGPU uniforms', () => {
    // The WebGL and WGSL vertex shaders must scale the share and then cap the look scale, not cap the size.
    expect(markerVertexSource()).toContain('uSectionShare * min( aLook.a,');
    expect(dotsGpuSource()).toContain('sectionShare * min(look.a,');
    expect(markerVertexSource()).toContain('MARKER_SECTION_POWER');
    expect(dotsGpuSource()).toContain('MARKER_SECTION_POWER');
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
    expect(gpu.sectionShare.value).toBeCloseTo(markerLimits(large).sectionShare);
    expect(gpu.minRadius.value).toBeCloseTo(MARKER_FLOOR_PX * large);
  });
});

// Follow-up 17's radius (no cap), the reference for the zoomed-out and intermediate sizes.
const followUp17Radius = (k: number, look: number, sectionPx: number) => {
  const { basePx, floorPx, sectionShare } = markerLimits(k);
  const pixel = Math.max(basePx * look, floorPx);
  const section =
    sectionShare *
    Math.min(look, MARKER_SECTION_LOOK_MAX) *
    Math.max(sectionPx, 0) ** MARKER_SECTION_POWER;
  return (pixel ** MARKER_BLEND + section ** MARKER_BLEND) ** (1 / MARKER_BLEND);
};
// Section radius on screen in px: up to the camera's maximum zoom (100) on a 2.3 um trunk (about 115 px) and beyond.
const EXTREME = [32, 64, 128, 256, 512, 1000, 5000];
const ALL_ZOOMS = [...ZOOMS, ...EXTREME];

describe('the marker size at extreme zoom', () => {
  const { small, medium, large } = MORPHOLOGY_LOCATION_SIZE_SCALE;
  const sizes = [small, medium, large];
  const diameter = (k: number, look: number, sectionPx: number) =>
    2 * markerRadiusPx(k, look, sectionPx);
  // The most a marker can measure across: the cap on the section term, plus the pixel term's share of the p-norm.
  const limit = (k: number, look: number) => {
    const { basePx, floorPx, sectionShare } = markerLimits(k);
    const most =
      (sectionShare / MARKER_SECTION_SHARE) *
      MARKER_SECTION_CAP_PX *
      Math.min(look, MARKER_SECTION_LOOK_MAX);
    return (
      2 *
      (Math.max(basePx * look, floorPx) ** MARKER_BLEND + most ** MARKER_BLEND) **
        (1 / MARKER_BLEND)
    );
  };

  it('stays within 0.3 px of Follow-up 17 for a section radius up to 16 px', () => {
    for (const k of sizes)
      for (const look of Object.values(STATES))
        for (let sectionPx = 0; sectionPx <= 16; sectionPx += 0.25)
          expect(
            Math.abs(diameter(k, look, sectionPx) - 2 * followUp17Radius(k, look, sectionPx))
          ).toBeLessThan(0.3);
  });

  it('is bounded: never over the limit, and Medium is about 18 px idle and 25 px emphasised at most', () => {
    for (const k of sizes)
      for (const look of Object.values(STATES))
        for (const sectionPx of EXTREME)
          expect(diameter(k, look, sectionPx)).toBeLessThan(limit(k, look));
    expect(diameter(medium, STATES.idle, 5000)).toBeGreaterThan(22);
    expect(diameter(medium, STATES.idle, 5000)).toBeLessThan(22.9);
    expect(diameter(medium, STATES.emphasizedSparse, 5000)).toBeGreaterThan(31);
    expect(diameter(medium, STATES.emphasizedSparse, 5000)).toBeLessThan(32);
    expect(diameter(small, STATES.idle, 5000)).toBeLessThan(18.1);
    expect(diameter(large, STATES.emphasizedSparse, 5000)).toBeLessThan(39.2);
    // At the camera's maximum zoom (a 115 px section radius on a 2.3 um trunk) Follow-up 17 gave 58 px for Medium idle.
    expect(diameter(medium, STATES.idle, 115)).toBeLessThan(22.9);
  });

  it('never decreases and never steps, from the soma to the extreme', () => {
    for (const k of sizes)
      for (const look of Object.values(STATES)) {
        let previous = markerRadiusPx(k, look, 0);
        for (let sectionPx = 0.1; sectionPx <= 1200; sectionPx += 0.1) {
          const radius = markerRadiusPx(k, look, sectionPx);
          expect(radius).toBeGreaterThanOrEqual(previous);
          expect(radius - previous).toBeLessThan(0.1);
          previous = radius;
        }
      }
  });

  it('keeps Small < Medium < Large and emphasised > idle > muted at every zoom, extreme ones too', () => {
    for (const sectionPx of ALL_ZOOMS) {
      for (const look of Object.values(STATES)) {
        const [s, m, l] = sizes.map((k) => markerRadiusPx(k, look, sectionPx));
        expect(s).toBeLessThan(m);
        expect(m).toBeLessThan(l);
      }
      for (const k of sizes) {
        const emphasised = markerRadiusPx(k, STATES.emphasizedSparse, sectionPx);
        const dense = markerRadiusPx(k, STATES.emphasizedDense, sectionPx);
        const idle = markerRadiusPx(k, STATES.idle, sectionPx);
        const muted = markerRadiusPx(k, STATES.muted, sectionPx);
        expect(emphasised).toBeGreaterThan(dense);
        expect(dense).toBeGreaterThan(idle);
        expect(idle).toBeGreaterThan(muted);
      }
    }
  });

  it('has the cap in both shaders and the same constants', () => {
    expect(markerVertexSource()).toContain('MARKER_SECTION_CAP_PX / MARKER_SECTION_SHARE');
    expect(markerVertexSource()).toContain('MARKER_CAP_SHARPNESS');
    expect(dotsGpuSource()).toContain('MARKER_SECTION_CAP_PX / MARKER_SECTION_SHARE');
    expect(dotsGpuSource()).toContain('MARKER_CAP_SHARPNESS');
    expect(dotsGpuSource()).toContain('let onSection = grown / pow(');
    expect(markerVertexSource()).toContain('float onSection = grown / pow(');
    expect(MARKER_CAP_SHARPNESS).toBe(6);
  });
});
