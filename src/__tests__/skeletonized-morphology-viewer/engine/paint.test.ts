// @vitest-environment node

import { describe, expect, it } from 'vitest';

import {
  Alpha,
  ArborState,
  arborStates,
  clickOutcome,
  decodePick,
  frameRows,
  hexBytes,
  paintSections,
  paintSpines,
  SECTION_PICK,
  SOMA_PICK,
  setGlow,
  spineColours,
  spineSwatch,
  tint,
} from '@/features/skeletonized-morphology-viewer/engine/paint';
import {
  ClickKind,
  ColourBy,
  DEFAULT_PALETTES,
  HitKind,
  SECTION_HIGHLIGHT,
} from '@/features/skeletonized-morphology-viewer/helpers';

import type { TSelection, TVisibility } from '@/features/skeletonized-morphology-viewer/types';

const SHOW_ALL: TVisibility = {
  hiddenTypes: [],
  hiddenArbors: [],
  hiddenSpineTypes: [],
  onlySelected: false,
};
const ARBORS = [
  { index: 0, type: 2 },
  { index: 1, type: 3 },
  { index: 2, type: 3 },
];
/** Rows: the soma, then two sections of arbor 0, one of arbor 1 and one of arbor 2. */
const ROW_ARBOR = new Int32Array([-1, 0, 0, 1, 2]);
const LIGHT = DEFAULT_PALETTES.light;
const NOTHING: TSelection = { arbor: null, section: null, spine: null };

describe('the arbors', () => {
  it('dims the arbors not selected, or hides them with "selected only"', () => {
    expect([...arborStates(ARBORS, null, SHOW_ALL)]).toEqual([0, 0, 0]);
    expect([...arborStates(ARBORS, 1, SHOW_ALL)]).toEqual([
      ArborState.Dimmed,
      ArborState.Shown,
      ArborState.Dimmed,
    ]);
    expect([...arborStates(ARBORS, 1, { ...SHOW_ALL, onlySelected: true })]).toEqual([
      ArborState.Hidden,
      ArborState.Shown,
      ArborState.Hidden,
    ]);
  });

  it('hides the arbors the key hides, by arbor or by neurite type', () => {
    expect([...arborStates(ARBORS, null, { ...SHOW_ALL, hiddenTypes: [3] })]).toEqual([0, 2, 2]);
    expect([...arborStates(ARBORS, 0, { ...SHOW_ALL, hiddenArbors: [0] })]).toEqual([2, 1, 1]);
  });
});

describe('the section texture', () => {
  it('paints the selected section in the highlight, hidden arbors out, the soma grey', () => {
    const out = new Uint8Array(ROW_ARBOR.length * 4);
    const states = new Uint8Array([ArborState.Shown, ArborState.Hidden, ArborState.Dimmed]);
    paintSections(
      { arbors: ARBORS as never, rows: { arbor: ROW_ARBOR } as never },
      ColourBy.Type,
      LIGHT,
      states,
      { arbor: 0, section: 2, spine: null },
      1,
      out
    );
    expect([...out.slice(0, 4)]).toEqual([128, 128, 128, Alpha.Normal]);
    expect([...out.slice(4, 8)]).toEqual([...hexBytes('#0033aa'), Alpha.Hover]);
    expect([...out.slice(8, 12)]).toEqual([...hexBytes(SECTION_HIGHLIGHT), Alpha.Selected]);
    expect(out[15]).toBe(Alpha.Hidden);
    expect(out[16]).toBeGreaterThan(128);
    expect(out[16]).toBeLessThan(255);
  });
});

describe('the section under the pointer', () => {
  const analysis = { arbors: ARBORS as never, rows: { arbor: ROW_ARBOR } as never };
  const states = new Uint8Array([ArborState.Shown, ArborState.Hidden, ArborState.Dimmed]);
  const paint = (selection: TSelection, hovered: number | null) => {
    const out = new Uint8Array(ROW_ARBOR.length * 4);
    paintSections(analysis, ColourBy.Type, LIGHT, states, selection, hovered, out);
    return out;
  };

  it('glows, the rest of its arbor faintly', () => {
    const out = paint(NOTHING, 2);
    expect([out[7], out[11]]).toEqual([Alpha.ArborHover, Alpha.Hover]);
  });

  it('leaves the section of a spine in focus unmarked', () => {
    expect(paint({ arbor: 0, section: 2, spine: 5 }, null)[11]).toBe(Alpha.Normal);
  });

  it('is set as a full repaint would', () => {
    const selected = { arbor: 0, section: 1, spine: null };
    for (const selection of [NOTHING, selected]) {
      const moved = paint(selection, 4);
      setGlow(moved, [4], Alpha.Normal);
      setGlow(moved, [1, 2], Alpha.ArborHover);
      setGlow(moved, [2], Alpha.Hover);
      expect(moved).toEqual(paint(selection, 2));
    }
  });
});

describe('the spine texture', () => {
  const analysis = { arbors: ARBORS as never, spineArbor: new Int32Array([0, 1, 2, -1]) };

  it('tints each spine from its neurite, or colours it by its type', () => {
    const byType = spineColours(
      analysis,
      ['thin', 'mushroom'],
      [1, 0, 0, 1],
      ColourBy.SpineType,
      LIGHT
    );
    expect([...byType.slice(0, 3)]).toEqual(hexBytes('#a552b7'));
    const byNeurite = spineColours(analysis, ['thin'], [0, 0, 0, 0], ColourBy.Type, LIGHT);
    expect([...byNeurite.slice(0, 3)]).toEqual(tint('#0033aa', 0.45));
  });

  it("splits the spines' swatch between the colours they are drawn in", () => {
    const spiny = {
      arbors: [
        { ...ARBORS[0], spines: 2 },
        { ...ARBORS[1], spines: 5 },
        { ...ARBORS[2], spines: 1 },
      ],
      totals: { spineTypes: [3, 0, 5] },
    } as never;
    const names = ['thin', 'stubby', 'mushroom'];
    const pale = (hex: string) => `rgb(${tint(hex, 0.45).join(' ')})`;
    expect(spineSwatch(spiny, names, ColourBy.Type, LIGHT)).toBe(
      `conic-gradient(${pale('#0033aa')} 0% 50%, ${pale('#ff0000')} 50% 100%)`
    );
    expect(spineSwatch(spiny, names, ColourBy.SpineType, LIGHT)).toBe(
      'conic-gradient(#a552b7 0% 50%, #34a88d 50% 100%)'
    );
    const one = { arbors: [{ ...ARBORS[0], spines: 2 }], totals: { spineTypes: [] } } as never;
    expect(spineSwatch(one, names, ColourBy.Type, LIGHT)).toBe(pale('#0033aa'));
  });

  it('fades the other spines around a focused one, and keeps it whatever hides its arbor', () => {
    const colours = new Uint8Array(12).fill(200);
    const out = new Uint8Array(16);
    const states = new Uint8Array([ArborState.Hidden, ArborState.Dimmed, ArborState.Shown]);
    paintSpines(colours, analysis.spineArbor, states, (s) => s !== 2, null, 3, out);
    expect([out[3], out[7], out[11], out[15]]).toEqual([
      Alpha.Hidden,
      Alpha.Normal,
      Alpha.Hidden,
      Alpha.Hover,
    ]);
    expect(out[4]).toBeLessThan(200);
    paintSpines(colours, analysis.spineArbor, states, () => true, 0, null, out);
    expect([out[0], out[3]]).toEqual([200, Alpha.Selected]);
    expect(out[12]).toBeLessThan(200);
  });

  it('moves the hover as a full repaint would, without painting the rest', () => {
    const colours = new Uint8Array(12).fill(200);
    const states = new Uint8Array([ArborState.Hidden, ArborState.Shown, ArborState.Shown]);
    const paint = (focused: number | null, hovered: number | null) => {
      const out = new Uint8Array(16);
      paintSpines(colours, analysis.spineArbor, states, () => true, focused, hovered, out);
      return out;
    };
    for (const [focused, from, to] of [
      [null, 1, 2],
      [null, 1, 0],
      [2, 3, 2],
      [null, null, 3],
    ] as const) {
      const moved = paint(focused, from);
      setGlow(moved, from === null ? [] : [from], Alpha.Normal);
      setGlow(moved, [to], Alpha.Hover);
      expect(moved).toEqual(paint(focused, to));
    }
  });
});

describe('picking', () => {
  it('reads a spine, a section or the soma back', () => {
    expect(decodePick(null)).toBeNull();
    expect(decodePick(7)).toEqual({ kind: HitKind.Spine, spine: 7 });
    expect(decodePick(SECTION_PICK + 12)).toEqual({ kind: HitKind.Section, row: 12 });
    expect(decodePick(SOMA_PICK)).toEqual({ kind: HitKind.Soma });
  });

  const spineRow = new Int32Array([3, -1, 0]);

  it("selects a neurite's section with its arbor, whatever is selected", () => {
    const selected = {
      kind: ClickKind.Select,
      selection: { arbor: 1, section: 3, spine: null },
    };
    const hit = { kind: HitKind.Section, row: 3 } as const;
    for (const before of [
      NOTHING,
      { arbor: 1, section: null, spine: null },
      { arbor: 0, section: 2, spine: null },
      { arbor: 1, section: 3, spine: 0 },
    ])
      expect(clickOutcome(hit, before, ROW_ARBOR, spineRow)).toEqual(selected);
  });

  it('focuses a spine with its section and arbor, where it has one', () => {
    const focus = (spine: number) =>
      clickOutcome({ kind: HitKind.Spine, spine }, NOTHING, ROW_ARBOR, spineRow);
    expect(focus(0)).toEqual({
      kind: ClickKind.Focus,
      selection: { arbor: 1, section: 3, spine: 0 },
    });
    for (const spine of [1, 2])
      expect(focus(spine)).toEqual({
        kind: ClickKind.Focus,
        selection: { arbor: null, section: null, spine },
      });
  });

  it('lets go of the whole selection on empty space', () => {
    for (const before of [
      { arbor: 1, section: 3, spine: null },
      { arbor: 1, section: null, spine: null },
      { arbor: 1, section: 3, spine: 0 },
      { arbor: null, section: null, spine: 1 },
    ])
      expect(clickOutcome(null, before, ROW_ARBOR, spineRow)).toEqual({
        kind: ClickKind.Select,
        selection: NOTHING,
      });
    expect(clickOutcome(null, NOTHING, ROW_ARBOR, spineRow).kind).toBe(ClickKind.None);
  });

  it('leaves the selection on the soma', () => {
    const focused = { arbor: 1, section: 3, spine: 0 };
    for (const hit of [{ kind: HitKind.Soma }, { kind: HitKind.Section, row: 0 }] as const)
      expect(clickOutcome(hit, focused, ROW_ARBOR, spineRow).kind).toBe(ClickKind.None);
  });
});

describe('framing', () => {
  it('centres the rows and fits the wider side with the margin', () => {
    const points = new Float32Array([0, 0, 0, 10, 2, 0, 100, 100, 100]);
    const axes: [[number, number, number], [number, number, number], [number, number, number]] = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ];
    const framed = frameRows(points, [[0, 2]], axes, 2, 1.1, 0.5);
    expect(framed?.target).toEqual([5, 1, 0]);
    expect(framed?.halfHeight).toBeCloseTo(2.5 * 1.1);
    expect(frameRows(points, [[0, 0]], axes, 1, 1, 1)).toBeNull();
    expect(frameRows(points, [[0, 1]], axes, 1, 1, 2)?.halfHeight).toBe(2);
  });
});
