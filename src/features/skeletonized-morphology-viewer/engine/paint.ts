/**
 * The colour and state of every section and spine, as the textures the shaders read: one RGBA texel each, the colour
 * in sRGB bytes and the state in alpha. Pure, so that what is drawn follows from the selection alone.
 */
import { match, P } from 'ts-pattern';

import {
  arborColour,
  ClickKind,
  ColourBy,
  HitKind,
  OTHER_NEURITE,
  OTHER_SPINE_TYPE,
  SECTION_HIGHLIGHT,
  SPINE_TYPE_COLORS,
} from '../helpers';

import type {
  IArbor,
  TAnalysis,
  TClick,
  TColourBy,
  THit,
  TSelection,
  TVec3,
  TVisibility,
} from '../types';

export const ArborState = { Shown: 0, Dimmed: 1, Hidden: 2 } as const;

/** What the shaders read from alpha: drawn plainly, under the pointer, selected or focused, or not at all. */
export const Alpha = { Normal: 255, Hover: 170, Selected: 110, Hidden: 0 } as const;

/** How far what is not selected fades towards grey: an arbor and its spines, and the other spines of a focused one. */
const ARBOR_FADE = 0.82;
const FOCUS_FADE = 0.78;
const GREY = 128;
/** How far a spine's colour goes towards white from its neurite's. */
const SPINE_TINT = 0.45;
/** Texels a row of a state texture holds. */
export const STATE_WIDTH = 256;

/** The sRGB bytes of a `#rrggbb` colour. */
export function hexBytes(hex: string): TVec3 {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const toLinear = (v: number) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const toSrgb = (c: number) =>
  Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055));

/** `hex` `share` of the way to white, mixed in linear light. */
export function tint(hex: string, share: number): TVec3 {
  return hexBytes(hex).map((v) => toSrgb(toLinear(v) * (1 - share) + share)) as TVec3;
}

/** Each arbor shown, dimmed as one not selected, or hidden: by the key, or as not selected with "selected only". */
export function arborStates(
  arbors: Pick<IArbor, 'index' | 'type'>[],
  arbor: number | null,
  visibility: TVisibility
): Uint8Array {
  const out = new Uint8Array(arbors.length);
  for (const a of arbors) {
    const hidden =
      visibility.hiddenArbors.includes(a.index) || visibility.hiddenTypes.includes(a.type);
    const other = arbor !== null && a.index !== arbor;
    out[a.index] = match({ hidden, other, only: visibility.onlySelected })
      .with({ hidden: true }, () => ArborState.Hidden)
      .with({ other: true, only: true }, () => ArborState.Hidden)
      .with({ other: true }, () => ArborState.Dimmed)
      .otherwise(() => ArborState.Shown);
  }
  return out;
}

function faded(rgb: TVec3, share: number): TVec3 {
  return rgb.map((v) => Math.round(v * (1 - share) + GREY * share)) as TVec3;
}

/** An arbor's neurite colour in sRGB bytes, faded towards grey where it is dimmed. */
export function arborRgb(
  arbor: Pick<IArbor, 'index' | 'type'>,
  colourBy: TColourBy,
  states: Uint8Array
): TVec3 {
  return faded(
    hexBytes(arborColour(arbor, colourBy)),
    states[arbor.index] === ArborState.Dimmed ? ARBOR_FADE : 0
  );
}

/** One texel per structure row, written into `out`: soma rows grey, the selected section in the highlight. */
export function paintSections(
  analysis: Pick<TAnalysis, 'arbors' | 'rows'>,
  colourBy: TColourBy,
  states: Uint8Array,
  selection: Pick<TSelection, 'section'>,
  hoveredArbor: number | null,
  out: Uint8Array
): void {
  const colours = analysis.arbors.map((a) => arborRgb(a, colourBy, states));
  const marked = hexBytes(SECTION_HIGHLIGHT);
  const { arbor } = analysis.rows;
  for (let r = 0; r < arbor.length; r++) {
    const a = arbor[r];
    const selected = r === selection.section;
    const rgb = match({ soma: a < 0, selected })
      .with({ soma: true }, () => [GREY, GREY, GREY])
      .with({ selected: true }, () => marked)
      .otherwise(() => colours[a]);
    out.set(rgb, r * 4);
    out[r * 4 + 3] = match({ soma: a < 0, state: states[a], selected, hovered: a === hoveredArbor })
      .with({ soma: true }, () => Alpha.Normal)
      .with({ state: ArborState.Hidden }, () => Alpha.Hidden)
      .with({ selected: true }, () => Alpha.Selected)
      .with({ hovered: true }, () => Alpha.Hover)
      .otherwise(() => Alpha.Normal);
  }
}

/** Each spine's own colour: its type's by spine type, else a pale tint of its arbor's neurites. */
export function spineColours(
  analysis: Pick<TAnalysis, 'arbors' | 'spineArbor'>,
  typeNames: string[],
  types: ArrayLike<number>,
  colourBy: TColourBy
): Uint8Array {
  const tints = analysis.arbors.map((a) => tint(arborColour(a, colourBy), SPINE_TINT));
  const other = tint(OTHER_NEURITE, SPINE_TINT);
  const byType = typeNames.map((name) => hexBytes(SPINE_TYPE_COLORS[name] ?? OTHER_SPINE_TYPE));
  const n = analysis.spineArbor.length;
  const out = new Uint8Array(n * 3);
  for (let s = 0; s < n; s++) {
    const rgb =
      colourBy === ColourBy.SpineType
        ? (byType[types[s]] ?? hexBytes(OTHER_SPINE_TYPE))
        : (tints[analysis.spineArbor[s]] ?? other);
    out.set(rgb, s * 3);
  }
  return out;
}

/** One texel per spine, written into `out`, from its colour, its arbor's state, the key, the pointer and the focus. */
export function paintSpines(
  colours: Uint8Array,
  spineArbor: Int32Array,
  states: Uint8Array,
  shownType: (spine: number) => boolean,
  focused: number | null,
  hovered: number | null,
  out: Uint8Array
): void {
  for (let s = 0; s < spineArbor.length; s++) {
    const state = spineArbor[s] < 0 ? ArborState.Shown : states[spineArbor[s]];
    const share = match({ focus: focused, own: s === focused })
      .with({ own: true }, () => 0)
      .with({ focus: P.number }, () => FOCUS_FADE)
      .otherwise(() => (state === ArborState.Dimmed ? ARBOR_FADE : 0));
    out.set(faded([colours[s * 3], colours[s * 3 + 1], colours[s * 3 + 2]], share), s * 4);
    const shown = s === focused || (shownType(s) && state !== ArborState.Hidden);
    out[s * 4 + 3] = match({ shown, own: s === focused, hovered: s === hovered })
      .with({ shown: false }, () => Alpha.Hidden)
      .with({ own: true }, () => Alpha.Selected)
      .with({ hovered: true }, () => Alpha.Hover)
      .otherwise(() => Alpha.Normal);
  }
}

/** Moves the hover from the texels `from` to `to`, as a full repaint would. */
export function moveHover(out: Uint8Array, from: Iterable<number>, to: Iterable<number>): void {
  for (const i of from) if (out[i * 4 + 3] === Alpha.Hover) out[i * 4 + 3] = Alpha.Normal;
  for (const i of to) if (out[i * 4 + 3] === Alpha.Normal) out[i * 4 + 3] = Alpha.Hover;
}

/** Pick values: a spine's number, a structure row from here, and the soma's. */
export const SECTION_PICK = 1 << 24;
export const SOMA_PICK = 1 << 25;

/** What a pick value read back is: `cellNearMiddle`'s number. */
export function decodePick(value: number | null): THit | null {
  return match(value)
    .with(null, () => null)
    .with(SOMA_PICK, () => ({ kind: HitKind.Soma }) as const)
    .when(
      (v) => v >= SECTION_PICK,
      (v) => ({ kind: HitKind.Section, row: v - SECTION_PICK }) as const
    )
    .otherwise((v) => ({ kind: HitKind.Spine, spine: v }) as const);
}

/** What a click does: a spine is focused, a neurite selects its arbor then its section, nothing lets go. */
export function clickOutcome(
  hit: THit | null,
  selection: TSelection,
  rowArbor: Int32Array,
  spineArbor: Int32Array
): TClick {
  return match(hit)
    .with(null, () =>
      match(selection)
        .with({ spine: P.number }, () => ({ kind: ClickKind.None }) as const)
        .with({ section: P.number }, () => ({
          kind: ClickKind.Select,
          selection: { ...selection, section: null },
        }))
        .with({ arbor: P.number }, () => ({
          kind: ClickKind.Select,
          selection: { arbor: null, section: null, spine: null },
        }))
        .otherwise(() => ({ kind: ClickKind.None }) as const)
    )
    .with({ kind: HitKind.Spine }, ({ spine }) => {
      const arbor = spineArbor[spine];
      return { kind: ClickKind.Focus, spine, arbor: arbor < 0 ? null : arbor };
    })
    .with({ kind: HitKind.Section }, ({ row }) => {
      const arbor = rowArbor[row];
      if (arbor < 0) return { kind: ClickKind.None } as const;
      const again = selection.arbor === arbor && selection.spine === null;
      return {
        kind: ClickKind.Select,
        selection: { arbor, section: again ? row : null, spine: null },
      };
    })
    .with({ kind: HitKind.Soma }, () => ({ kind: ClickKind.None }) as const)
    .exhaustive();
}

/** The target and half height that fit the rows' points in the view without turning it. */
export function frameRows(
  points: Float32Array,
  ranges: [number, number][],
  axes: [TVec3, TVec3, TVec3],
  aspect: number,
  margin: number,
  leastHalf: number
): { target: TVec3; halfHeight: number } | null {
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (const [first, end] of ranges) {
    for (let i = first; i < end; i++) {
      for (let k = 0; k < 3; k++) {
        const [ax, ay, az] = axes[k];
        const v = points[i * 3] * ax + points[i * 3 + 1] * ay + points[i * 3 + 2] * az;
        lo[k] = Math.min(lo[k], v);
        hi[k] = Math.max(hi[k], v);
      }
    }
  }
  if (!(lo[0] <= hi[0])) return null;
  const target: TVec3 = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    const middle = (lo[k] + hi[k]) / 2;
    for (let c = 0; c < 3; c++) target[c] += axes[k][c] * middle;
  }
  const halfWidth = Math.max((hi[0] - lo[0]) / 2, leastHalf);
  const halfHeight = Math.max((hi[1] - lo[1]) / 2, leastHalf);
  return { target, halfHeight: Math.max(halfHeight, halfWidth / aspect) * margin };
}
