import type { Dataset } from 'h5wasm';
import type { ComponentProps } from 'react';
import type { ICircuitSonataConfiguration } from '@/api/entitycore/types/entities/circuit';
import type { NodesGrid } from '@/features/circuit-nodes/components/nodes-grid';
import type { TKeptMatrixProps } from '@/features/circuit-nodes/connectivity/table-matrix';
import type { DownloadProgress } from '@/utils/h5/fs';

export const ColumnKindDict = {
  Numeric: 'numeric',
  Categorical: 'categorical',
  String: 'string',
  SyntheticNodeId: 'synthetic-node-id',
} as const;

export type ColumnKind = (typeof ColumnKindDict)[keyof typeof ColumnKindDict];

export const NodesSessionStatus = {
  Idle: 'idle',
  Loading: 'loading',
  Ready: 'ready',
  Error: 'error',
} as const;
export type TNodesSessionStatus = (typeof NodesSessionStatus)[keyof typeof NodesSessionStatus];

export const ConnectivityStatus = {
  Idle: 'idle',
  Loading: 'loading',
  Ready: 'ready',
  Error: 'error',
} as const;

export const PickAllState = { All: 'all', Some: 'some', None: 'none' } as const;
export type TPickAllState = (typeof PickAllState)[keyof typeof PickAllState];

export const POSITION_COLUMNS = ['x', 'y', 'z'] as const;

/** What a menu lists a node's own properties under, its neuron sets among them. */
export const NEURON_HEADING = 'Neuron';

export type ColumnMeta = {
  name: string;
  kind: ColumnKind;
  dtype?: string;
  library?: string[];
  /** What a header calls it, for a column a host added; the file's go by their names. */
  label?: string;
  /** What a menu lists it under, where it is no neuron's property, such as a compartment's. */
  heading?: string;
};

export type SortDirection = 'asc' | 'desc';

export type SortItem = {
  column: string;
  direction: SortDirection;
};

export type TextFilterOp = 'contains' | 'equals' | 'notEqual' | 'startsWith' | 'endsWith';

export const ColumnFilterType = {
  Text: 'text',
  Number: 'number',
  Set: 'set',
} as const;

export type TextFilter = {
  filterType: typeof ColumnFilterType.Text;
  type: TextFilterOp;
  filter: string;
};

export const NumberFilterOp = {
  Equals: 'equals',
  NotEqual: 'notEqual',
  LessThan: 'lessThan',
  LessThanOrEqual: 'lessThanOrEqual',
  GreaterThan: 'greaterThan',
  GreaterThanOrEqual: 'greaterThanOrEqual',
  InRange: 'inRange',
} as const;
export type TNumberFilterOp = (typeof NumberFilterOp)[keyof typeof NumberFilterOp];

export type NumberFilter = {
  filterType: typeof ColumnFilterType.Number;
  type: TNumberFilterOp;
  /** As typed, since a number would round a 64-bit id. */
  filter: string;
  filterTo?: string;
};

export type SetFilter = {
  filterType: typeof ColumnFilterType.Set;
  values: string[];
};

export type FilterOperator = 'AND' | 'OR';

export type CombinedTextFilter = {
  filterType: typeof ColumnFilterType.Text;
  operator: FilterOperator;
  conditions: TextFilter[];
};

export type CombinedNumberFilter = {
  filterType: typeof ColumnFilterType.Number;
  operator: FilterOperator;
  conditions: NumberFilter[];
};

export type ColumnFilter =
  | TextFilter
  | NumberFilter
  | SetFilter
  | CombinedTextFilter
  | CombinedNumberFilter;

export type FilterModel = Record<string, ColumnFilter>;

export type GetRowsRequest = {
  start: number;
  end: number;
  sort?: SortItem[];
  filter?: FilterModel;
  columns: string[];
};

export type GetRowsResponse = {
  rows: Record<string, string | number>[];
  total: number;
};

/** The rows a sort and filter list, as CSV under the columns' names. */
export type CsvRequest = Omit<GetRowsRequest, 'start' | 'end'>;

/**
 * Takes the next part of a CSV, with how many of its rows are written so far and how many
 * there are; false ends it there.
 */
export type CsvPartHandler = (
  part: Uint8Array<ArrayBuffer>,
  done: number,
  total: number
) => boolean | Promise<boolean>;

export type CsvExport = (request: CsvRequest, onPart: CsvPartHandler) => Promise<void>;

export type OpenRequest = {
  populationKey: string;
  fileKey: string;
  url: string;
  headers: Record<string, string>;
};

export type OpenResponse = {
  rowCount: number;
  columns: ColumnMeta[];
};

/**
 * A whole column in node-index order, in the compact form the worker already
 * holds it: a typed array for numeric columns (the synthetic node id is an
 * identity `Uint32Array`), and the `@library` strings plus one library index
 * per node for categorical ones. Only string columns cost a JS value per node.
 *
 * The arrays are fresh copies, so the worker can transfer them across the
 * boundary instead of structured-cloning per-node values.
 */
export type ColumnValues =
  | { kind: typeof ColumnKindDict.Numeric; values: Float32Array | Float64Array | Uint32Array }
  | { kind: typeof ColumnKindDict.Categorical; library: string[]; indices: Uint32Array }
  | { kind: typeof ColumnKindDict.String; values: string[] };

/**
 * A per-node column computed outside the node file, in node-index order: a
 * number per node, such as a simulation's spike statistics, `NaN` where a node
 * has none; or, given a library, an index into it per node, such as whether a
 * node is in one of the simulation's neuron sets. The second pages, sorts and
 * filters like a categorical column of the file's own.
 */
export type DerivedColumn =
  | { name: string; values: Float64Array }
  | { name: string; library: string[]; indices: Uint32Array };

/**
 * Everything a 3D viewer needs from a node population, in one read.
 *
 * Flat typed arrays rather than per-node objects: they cross the worker
 * boundary as transferables, so a population of any size costs one detach
 * instead of a structured clone. `Float32Array` is enough for every reader,
 * including electrode placement: micron coordinates spanning ~10⁴ µm keep
 * ~10⁻³ µm of resolution in f32, at half the memory and transfer of f64.
 */
export type NodeGeometry = {
  count: number;
  /** flat `[x, y, z, ...]`, one triple per node, in file order */
  positions: Float32Array;
  /** flat `[x, y, z, w, ...]` quaternions; null when the population declares none */
  orientations: Float32Array | null;
  /**
   * Morphology name per node; null when not requested (see
   * {@link NodeGeometryOptions.withMorphologies}), when the population has no
   * `morphology` column, or when `usePopulationsPlacement` skipped it for a
   * `virtual` population, which is drawn as somas and has no use for it.
   */
  morphologies: string[] | null;
  /** How many cells have no position yet, while a large file is still read. */
  missing?: number;
};

/**
 * Gets the positions of the cells, again with more of them each time while a large file is read.
 */
export type TPositionsHandler = (geometry: NodeGeometry) => void;

export type NodeGeometryOptions = {
  /**
   * Read the `morphology` column too. Off by default, because it is the one
   * part of {@link NodeGeometry} that cannot cross the worker boundary as a
   * transferable: it decodes to one JS string per node, which at region scale
   * is the single largest allocation in the payload.
   *
   * Only callers that resolve a morphology *file* from the name need it; the
   * somas-only viewer does not.
   */
  withMorphologies?: boolean;
  /**
   * Read the four `orientation_*` columns too. Off by default: they pack into a
   * `count * 4` `Float32Array`, which is 64 MB on a four-million-node circuit
   * and is packed, transferred and dropped again by any viewer that only places
   * somas.
   *
   * Only callers that turn a morphology into world space need them.
   */
  withOrientations?: boolean;
};

export type { DownloadProgress } from '@/utils/h5/fs';

/** Told how much of a download is in. */
export type TProgressHandler = (progress: DownloadProgress) => void;

/** Makes a new download address and headers, for a link that has ended. */
export type TDownloadRequestBuilder = () => Promise<Pick<OpenRequest, 'url' | 'headers'>>;

/** The rows of a table from `start` up to `end`, `end` not included. */
export type TRowRange = { start: number; end: number };

/**
 * What to read for a column: its values, and the list they point into. Null for what is not needed.
 */
export type TColumnSource = { column: Dataset | null; list: Dataset | null };

export type NodePopulation = {
  name: string;
  type: string;
  file: string;
};

export type EdgePopulation = {
  name: string;
  type: string;
  file: string;
};

/** Each property a neuron set's form offers, with its values; obi-one leaves out one with too many. */
export type TOfferedProperties = Readonly<Record<string, readonly string[]>>;

/** A property neuron set's `filter_dict`: the values kept per property. */
export type TPropertyFilter = Record<string, string[]>;

export type ParsedCircuitConfig = {
  nodes: NodePopulation[];
  edges: EdgePopulation[];
  circuitAssetId: string;
  /**
   * The `circuit_config.json` as served, manifest variables unresolved.
   *
   * Kept alongside the parsed populations because morphology lookup needs
   * fields this shape does not carry (`components`, `alternate_morphologies`),
   * and re-downloading the config to read them would be a second request for
   * bytes already in hand.
   */
  raw: ICircuitSonataConfiguration;
};

export type ViewMode = 'nodes' | 'connectivity' | 'edges';

/** A view's grid: everything but the columns on show, which the grid keeps across views. */
export type TKeptGridProps = Omit<
  ComponentProps<typeof NodesGrid>,
  'visibleColumns' | 'onVisibleColumnsChange'
>;

/** Holds the one nodes table that the views under it share. */
export type TGridKeeper = {
  /** The box the kept grid is drawn in, moved into whichever view gives it room. */
  node: HTMLDivElement;
  /** The nodes session the kept grid reads, once a view has shown one. */
  session: string | null;
  show: (session: string, props: TKeptGridProps) => void;
};

/** Holds the one connectivity matrix that the views under it share. */
export type TMatrixKeeper = {
  /** The box the kept matrix is drawn in, moved into whichever view gives it room. */
  node: HTMLDivElement;
  /** The nodes session the kept matrix is over, while it is up. */
  session: string | null;
  show: (session: string, props: TKeptMatrixProps) => void;
  drop: () => void;
};

/** What a table's pane says on its bar once it is shut: what it shows. */
export function tablePaneTitle(view: ViewMode): string {
  return view === 'connectivity' ? 'Connectivity' : 'Neuron Table';
}

export type PreferredColumn = {
  name: string;
  width?: number;
};

export const PREFERRED_COLUMNS: readonly PreferredColumn[] = [
  { name: 'node_id', width: 80 },
  { name: 'region', width: 80 },
  { name: 'layer', width: 70 },
  { name: 'mtype', width: 90 },
  { name: 'etype', width: 80 },
  { name: 'morph_class', width: 110 },
  { name: 'synapse_class', width: 120 },
  { name: 'morphology', width: 180 },
  { name: 'me_combo', width: 160 },
  { name: 'x', width: 100 },
  { name: 'y', width: 100 },
  { name: 'z', width: 100 },
];
