import type { ICircuitOverlayGroup } from '@/features/scan-config/components/model-preview/electrode-locations-overlay';
import type { ViewControls } from '@/features/viewer-3d/engine/scene-view';
import type { SectionType } from '../section-type';
import type { CircuitSpikes } from '../types';
import type { MortonSorted } from './load/morton';
import type { TreeMorphology } from './load/tree';
import type { LocationOptions } from './pointer';

export type Vec3 = [number, number, number];

/** A box in µm in the data's frame. */
export interface Box {
  min: Vec3;
  max: Vec3;
}

export interface Population {
  name: string;
  cells: number;
}

/** A circuit's morphologies, in µm in the circuit's frame with `centre` taken off every position. */
export interface CircuitMorphologyData {
  /** Eight floats a segment: x, y, z and radius of its near end, then of its far end. */
  segments: Float32Array;
  /** Each segment's cell, numbered through `populations` in their order. */
  segmentCells: Uint32Array;
  /** Each segment's section type, as in SWC: 2 axon, 3 basal dendrite, 4 apical dendrite. */
  segmentTypes: Uint8Array;
  /**
   * Four floats a cell: x, y, z and radius of its soma. A cell with no morphology has a radius of zero, and one with no
   * position has NaN for x, y and z.
   */
  somas: Float32Array;
  populations: Population[];
  centre: Vec3;
  /** Around every segment's ends and every soma that has a position. */
  bounds: Box;
  /**
   * From a pack that keeps them: by population name, then by section type, the box of the population's points of
   * that type.
   */
  boxes?: Record<string, Record<string, Box>>;
  /**
   * Where each cell's morphology was read whole, as for a small circuit: that morphology, null for a cell drawn as its
   * soma alone, and where its segments start in `segments`, in their order there.
   */
  trees?: { morphologies: readonly (TreeMorphology | null)[]; firstSegments: Uint32Array };
  /**
   * Where the morphologies' dendrograms were charted: their segments and somas laid out as those, in the same order
   * and frame as `segments` and `somas`, a cell with none as it is.
   */
  chart?: { segments: Float32Array; somas: Float32Array };
  /**
   * Where the segments are read from a box at a time, at the level the view wants of each, in place of `segments`,
   * which are then none, and never with `trees`.
   */
  chunks?: MorphologyChunks;
}

/** Some of a circuit's segments, in the arrays `CircuitMorphologyData` has them in. */
export type MorphologySegments = Pick<
  CircuitMorphologyData,
  'segments' | 'segmentCells' | 'segmentTypes'
>;

/** What a pack's packed ends are counted in (`load/packed-ends.ts`): its grid, µm, and its radius steps to a doubling. */
export interface Packing {
  gridUm: number;
  radiusSteps: number;
}

/**
 * A box's segments as a read hands them over: `segments` as `MorphologySegments` has them, or packed, five words each,
 * where the read was asked for that. `clamped` counts the box's segments that did not fit packed, and were cut short
 * or given another radius: as the pack has them, some of which the page may not draw.
 */
export type BoxSegments = Omit<MorphologySegments, 'segments'> & {
  segments: Float32Array | Uint32Array;
  clamped?: number;
};

/**
 * A level of a pack: what it left out, end branches shorter than `pruneUm`, then points within `toleranceUm` of the
 * path, and its segments in each box.
 */
interface PackLevel {
  toleranceUm: number;
  pruneUm: number;
  segments: Uint32Array;
}

/**
 * Where a pack's segments lie: boxes of space, six floats a box, its least x, y and z then its greatest, in µm in the
 * data's frame, and the pack's levels, the finest first. A box holds both ends of each of its segments: a chunk's cube,
 * grown by as far as the chunk's segments reach past it.
 */
export interface PackBoxes {
  boxes: Float32Array;
  levels: PackLevel[];
}

/** A box of a pack at one of its levels. */
export interface BoxRead {
  level: number;
  box: number;
}

/** A pack's segments, read a box at a time as the view wants them. */
export interface MorphologyChunks extends PackBoxes {
  packing: Packing;
  /**
   * The segments of each box asked for, at its level, in that order, their cells numbered as the data's, their ends
   * `packed` or as floats. The arrays are the caller's from then on: the stream detaches them once it is done with
   * them.
   */
  read(wanted: BoxRead[], packed?: boolean): Promise<BoxSegments[]>;
  /** Where the pack is still coming in: a box is read at a level once its bytes are in. None, and the whole is. */
  arrival?: PackArrival;
}

/** How much of a pack coming in is in, and how much each box needs. */
export interface PackArrival {
  /** Of each level, how much of the file each box needs in to be read at it. */
  readableAt: Float64Array[];
  /** How much of the file is in. */
  received(): number;
  /** `listener` told each time more is in; returns what stops that. */
  listen(listener: () => void): () => void;
}

/** How much of a pack read a box at a time is drawn. */
export interface DetailRules {
  /**
   * The most segments drawn at once, each box's counted to a whole number of the arena's blocks; where every box's
   * coarsest level is kept, of the finer levels alone.
   */
  budget: number;
  /** A level is fine enough for a box where its tolerance spans this many device pixels or fewer. */
  pixels: number;
  /**
   * Whether every box, however far, in view or not, is drawn at least at the finest level finer than the coarsest that
   * the whole pack at fits the budget: coarser would save nothing, and close up their long segments show.
   */
  wholeFloor?: boolean;
  /**
   * On WebGPU, whether the segments hidden behind others are left out, tested on the GPU, and so the somas drawn alone;
   * off, all are drawn.
   */
  culling: boolean;
}

/**
 * The occlusion's wide term on WebGPU, which shades the circuit's shape where the fine term shades a soma against its
 * neighbours. Set from the Debug menu while it is tried out.
 */
export interface IWideOcclusion {
  /** The power what it multiplies the picture by is raised to; 0 for none. */
  strength: number;
  /** How far it reaches, as a share of the view's height. */
  reach: number;
}

/** What the culling's tests counted: the segments of the blocks tested, those kept to hide others, and those drawn. */
export interface CullTally {
  tested: number;
  kept: number;
  drawn: number;
}

/** What the culling's tests last counted, and the boxes with a segment kept. */
export interface CullCounts extends CullTally {
  boxes: number;
}

/**
 * What the culling's tests left, read back: their counts, a bit a block of the arena with a segment kept, and what was
 * told of their frame (`DetailStream.frameRest`).
 */
export interface CullRead extends CullTally {
  marked: Uint32Array;
  rest: number;
  /** Whether more segments were seen than a frame may draw, so that the frame drew part of them. */
  clamped: boolean;
}

/** What a view draws of morphologies read a box at a time. */
export interface DetailStats extends DetailRules {
  /**
   * The segments in the arena, holes left out, drawn all where nothing culls them; and what the levels the view wants
   * come to.
   */
  drawn: number;
  wanted: number;
  /** What those levels take of the budget, in whole blocks of the arena; where `base`, the finer levels alone. */
  room: number;
  /** Whether every box's coarsest level is kept, which the budget does not count. */
  base: boolean;
  /** Each level's tolerance, µm, and the boxes drawn at it, the finest first. */
  levels: { toleranceUm: number; boxes: number }[];
  /** The boxes in view left out for the budget, which only their somas stand for. */
  leftOut: number;
  /** The level every box is drawn at the least, which the whole pack at fits the budget (`wholeFloor`); -1 for none. */
  floor: number;
  /** What the culling counted; null where it does not cull. */
  culled: CullCounts | null;
}

/** A circuit's somas as the page placed them, before any morphology is in. */
export interface CircuitSomas {
  /** Three floats a cell, x, y, z in µm in the circuit's frame, numbered through `populations` in their order. */
  positions: Float32Array;
  populations: Population[];
}

/** A CSS colour for each type of section, which a lone cell is drawn in, to tell its dendrites from its axon. */
export interface SectionColors {
  soma: string;
  axon: string;
  basalDendrite: string;
  apicalDendrite: string;
  unknown: string;
}

/**
 * Each cell's column of a palette, as the somas view takes its colours. A column is a CSS colour, section colours, null
 * for the default colour, or false for a cell that is not drawn. A cell past the end of `columnByCell` is in the
 * default colour. The view draws in one set of section colours, the last in the palette; a soma alone is in that set's
 * soma colour.
 */
export interface CellColors {
  palette: (string | SectionColors | null | false)[];
  columnByCell: Uint16Array;
}

/** An electrode array's contacts, or the marker of its origin, in µm in the circuit's frame: the host's overlays. */
export type ElectrodeGroup = Omit<ICircuitOverlayGroup, 'name'>;

/**
 * Where an array was moved to and how it is turned, once the gesture that moved it ends: its origin in µm in the
 * circuit's frame, and its rotation about x, y and z in degrees.
 */
export interface ElectrodeTransform {
  id: string;
  origin: { x: number; y: number; z: number };
  rotation: { x: number; y: number; z: number };
}

export interface IVoxelLattice {
  /** The axes along which the planes follow each other, the rows of a plane, and the boxes of a row. */
  axes: Vec3;
  /** The first row of each plane, then the number of rows. */
  planes: Uint32Array;
  /** The first box of each row, then the number of boxes. */
  rows: Uint32Array;
}

/** Where a layer's x, y and z point in the circuit's frame: unit vectors at right angles, right-handed. */
export type TVoxelFrame = readonly [Vec3, Vec3, Vec3];

/** Boxes drawn through the cells, each with its own size, colour and opacity. */
export interface IVoxelLayer {
  /** Three floats each: x, y and z in µm in the layer's frame. */
  centres: Float32Array;
  /** Three floats each: its width along x, y and z of the layer's frame in µm. */
  sizes: Float32Array;
  /** Four floats each: its colour in sRGB and its opacity. */
  looks: Float32Array;
  lattice: IVoxelLattice;
  /** How the layer's frame is turned from the circuit's, which it is otherwise. */
  frame?: TVoxelFrame | null;
  /** One box's edges drawn over all else, as the one under the pointer: its index among the boxes, and their colour. */
  outline?: { box: number; color: string } | null;
}

/** Synapses in one colour: three floats each, x, y and z in µm in the circuit's frame. */
export interface SynapseGroup {
  color: string;
  coordinates: Float32Array | readonly number[];
}

/** A contact drawn at a point of the view: its array, and where it is in the circuit's frame. */
export interface ElectrodeHit {
  id: string;
  contact: Vec3;
}

/** Fractions of the view's width and height, from its top left corner. */
export interface ScreenPoint {
  x: number;
  y: number;
}

/** A point of a cell's section, as a morphology location names it. */
export interface SectionSpot {
  cell: number;
  /** The section's SONATA number; null where OBI-One sent none. */
  sonataId: number | null;
  type: SectionType;
  /** How far along the section, from 0 at its start to 1 at its end. */
  offset: number;
  /** Where the view draws it. */
  screen: ScreenPoint;
}

/** A morphology location to mark on a cell: its section's SONATA number, how far along, and in what colour. */
export interface LocationMarker {
  cell: number;
  sonataId: number;
  offset: number;
  color: string;
  /** How large it is drawn against the marker radius; 1 by default. */
  scale?: number;
}

/** A request to frame some of the markers (`ViewLocations.focus`). */
export interface LocationFocus {
  indices: readonly number[];
}

/** Where a marker is drawn, and on what type of section; `visible` false where it is behind the eye. */
export interface MarkerOnScreen {
  type: SectionType;
  screen: ScreenPoint;
  visible: boolean;
}

/** Morphology locations: the markers the view draws, and what the pointer does over them and the sections. */
export interface ViewLocations extends LocationOptions {
  markers: readonly LocationMarker[];
  /**
   * Frames these markers (indices into `markers`) when the object is new: a request, not state, so a new object with
   * the same indices frames them again.
   */
  focus?: LocationFocus;
  /** The marker size setting: a multiplier on the automatic dot sizes, 1 for Medium. */
  scale: number;
  onMarkersOnScreen?: (markers: readonly (MarkerOnScreen | null)[]) => void;
}

/** What the page drives a circuit's morphologies through, whichever engine draws them. */
export interface CircuitMorphologyView extends ViewControls {
  /**
   * Show these morphologies in place of the somas of the same cells, framing the view only as those would be; over
   * somas of other cells, none. Without somas, frame the view on the morphologies. Null shows none, and the somas again.
   * With `follow`, a view not moved since it was last framed is framed again on these, as morphologies coming in one at
   * a time want. The arrays are kept, not copied.
   */
  setData(data: CircuitMorphologyData | null, follow?: boolean): void;
  /** How much is drawn of morphologies read a box at a time (`CircuitMorphologyData.chunks`). */
  setDetailRules(rules: Partial<DetailRules>): void;
  /** Told what is drawn of morphologies read a box at a time whenever it changes, and null where there are none. */
  onDetail(listener: (detail: DetailStats | null) => void): () => void;
  readonly wideOcclusion: IWideOcclusion;
  setWideOcclusion(wide: Partial<IWideOcclusion>): void;
  /**
   * Show these somas, each a sphere as the somas view drew them, in `colors` where given; null shows none. The view is
   * framed on them unless the populations on show before, or these, take in the others. The positions are kept, not
   * copied.
   */
  setSomas(
    somas: CircuitSomas | null,
    colors?: CellColors | null,
    ordered?: Promise<MortonSorted>
  ): void;
  /** A soma's radius, µm. */
  setSomaRadius(radius: number): void;
  /** How opaque the somas are, from 0 to 1; a spiking soma is opaque all the same. */
  setSomaOpacity(opacity: number): void;
  /**
   * How crowded each of `somas`' neighbourhoods is, a byte a cell (`crowding`); null takes each as half crowded. Taken
   * only while those somas are the ones shown.
   */
  setCrowding(somas: CircuitSomas, crowding: Uint8Array | null): void;
  /** Null draws every cell in the default colour. The same object again paints nothing: hand over a new one. */
  setCellColors(colors: CellColors | null): void;
  setDefaultColor(color: string): void;
  /** Draw this cell apart from the rest; null draws none so. */
  setHighlight(cell: number | null): void;
  /**
   * The cell drawn at a point of the view, in CSS pixels from its top left corner, or the nearest within a few pixels;
   * null where there is none. A cell that is not drawn is not found, and a pick that cannot be made finds none.
   */
  pick(x: number, y: number): Promise<number | null>;
  /** Whether the view is still moving, a gesture's glide included: what is under the pointer is about to change. */
  readonly moving: boolean;
  /**
   * The point of a section drawn at a point of the view, in CSS pixels, or the nearest within a few pixels, of a cell
   * whose morphology was read whole; on its soma, the soma's section halfway. Null where there is none.
   */
  pickSection(x: number, y: number): Promise<SectionSpot | null>;
  /** Mark these locations in front of the cells; a marker whose cell's morphology is not in, or has no such section, waits. */
  setLocationMarkers(markers: readonly LocationMarker[]): void;
  /** The marker size setting: a multiplier on the automatic dot sizes, 1 for Medium. */
  setLocationMarkerScale(scale: number): void;
  /**
   * Frame the markers with these indices that are drawn: the camera moves its target and distance, not its direction,
   * to show their box with some room round it, never nearer than a few tens of µm across and never farther than the
   * whole-cell fit; it eases there (or jumps, for those who prefer less motion) and the markers are drawn larger for
   * a second. Returns whether any is drawn; if none is yet, whose morphology is on its way, the framing waits for the
   * first of them and a gesture of the user's cancels it.
   */
  frameLocations(indices: readonly number[]): boolean;
  /** Outline the marker with this index, which the pointer is on; null outlines none. */
  setHoveredMarker(index: number | null): void;
  /** The marker drawn at a point of the view, in CSS pixels, or the nearest within a few pixels: its index and where it is. */
  markerAt(x: number, y: number): ({ index: number } & MarkerOnScreen) | null;
  /** Told where each marker is drawn after every frame, null for one that is not; a frame is drawn for a new listener. */
  onMarkersOnScreen(listener: (markers: readonly (MarkerOnScreen | null)[]) => void): () => void;
  setElectrodes(electrodes: readonly ElectrodeGroup[], highlighted: string | null): void;
  /** A contact's radius, in µm. */
  setElectrodeRadius(radius: number): void;
  /** Draw these boxes through the cells and under the electrodes, in place of any drawn before; null for none. */
  setVoxels(voxels: IVoxelLayer | null): void;
  /**
   * Draw these synapses on the cells, a dot 0.5 µm round and 2 device pixels at the least each, hidden by what is nearer
   * the eye. Other groups are drawn again; the same ones, nothing.
   */
  setSynapses(groups: readonly SynapseGroup[]): void;
  /**
   * The electrode drawn at a point of the view, in CSS pixels from its top left corner, or the nearest within a few
   * pixels: its array and the contact's position. Null where there is none.
   */
  electrodeAt(x: number, y: number): ElectrodeHit | null;
  /** The point of the circuit drawn at a point of the view, in CSS pixels, as deep in the view as `depthOf`. */
  fromScreen(x: number, y: number, depthOf: Vec3): Vec3;
  /**
   * Replay these spikes over the cells, each glowing as it fires and fading after, from the start and paused; null
   * replays none. A spike's cell is the cell of that number.
   */
  setSpikes(spikes: CircuitSpikes | null): void;
  /** Move the replay to this moment, in simulated ms. */
  seekSpikes(timeInMs: number): void;
  /** Played at the end, the replay starts again from the beginning. */
  setSpikesPlaying(playing: boolean): void;
  /** Simulated ms a second of the replay. */
  setSpikeSpeed(speed: number): void;
  /** The seconds a spike takes to fade to 1/e. */
  setSpikeAfterglow(seconds: number): void;
  /**
   * Whether spiking cells give off light while there are spikes: a glow round them on a dark background, a veil of
   * their colour on a light one, and shown through what covers them a little. Drawn round morphologies on WebGPU only.
   */
  setSpikeGlow(on: boolean): void;
  /** Told the replay's moment whenever it moves, a frame at a time while it plays. */
  onSpikeTime(listener: (timeInMs: number) => void): () => void;
  /** Told when the replay plays or stops, the end of the spikes included. */
  onSpikesPlaying(listener: (playing: boolean) => void): () => void;
  setDark(dark: boolean): void;
  /** Turn the view slowly about the screen's vertical, but not while a pointer holds it. */
  setSpin(on: boolean): void;
  resetView(): void;
  /** Zoom in a little and back out once, to point at the view; any move of the user's ends it. */
  nudge(): void;
  /**
   * Morph the morphologies whose dendrograms were charted into those, or back, over 0.6 s; the markers and the pick go
   * with them. The dendrogram faces the eye and is not turned.
   */
  setDendrogram(shown: boolean): void;
  /** Draw the axons' segments, or leave them out, as if they were not there: seen, hiding others, or picked. */
  setAxons(shown: boolean): void;
  /** How near the view is, 1 as `resetView` frames it; the pixel scale's listeners hear when it changes. */
  readonly zoom: number;
  setZoom(zoom: number): void;
  /** The view as it is on show, over its background, a pixel a device pixel; null where the browser has no 2D canvas. */
  snapshot(): HTMLCanvasElement | null;
  /** Told when a wheel turned outside fullscreen without Ctrl, which scrolls the page instead of zooming. */
  onWheelWithoutCtrl(listener: () => void): () => void;
  dispose(): void;
}
