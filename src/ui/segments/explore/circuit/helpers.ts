import { keyBy } from 'es-toolkit/compat';
import { atom } from 'jotai';
import { atomWithReset } from 'jotai/utils';

import type { ICircuit } from '@/api/entitycore/types/entities/circuit';
import type { TDerivationType } from '@/api/entitycore/types/entities/derivation';
import type { HierarchyNode, HierarchyTreeResponse } from '@/api/entitycore/types/shared/hierarchy';
import type { EntityCoreResponse } from '@/api/entitycore/types/shared/response';

export const CircuitRepresentationView = {
  Flat: 'flat',
  Hierarchy: 'hierarchy',
} as const;
export type TCircuitRepresentationView =
  (typeof CircuitRepresentationView)[keyof typeof CircuitRepresentationView];

/**
 * Grid-context factor key under which the circuit plugin publishes its representation view.
 * Only the circuit plugin supplies it, so contextual `available` rules can gate hierarchy-only
 * columns without the shared host knowing about circuits.
 */
export const CIRCUIT_VIEW_FACTOR = 'circuitView';

export const circuitRepresentationViewAtom = atomWithReset<TCircuitRepresentationView>('hierarchy');
export const resetFilterSignalAtom = atom(0);

export interface HierarchyOutputNode extends Omit<HierarchyNode, 'children'>, ICircuit {
  sub_circuits: HierarchyOutputNode[];
  isFiltered: boolean;
}

const byNameThenId = (a: HierarchyNode, b: HierarchyNode) =>
  (a.name ?? '').localeCompare(b.name ?? '') || a.id.localeCompare(b.id);

function sortTree(nodes: HierarchyNode[]): HierarchyNode[] {
  nodes.sort(byNameThenId);
  for (const node of nodes) sortTree(node.children);
  return nodes;
}

/** One tree for the grid: a circuit has one row, under its first parent in the order of the trees. */
export function mergeHierarchyTrees(trees: ReadonlyArray<HierarchyTreeResponse>): HierarchyNode[] {
  const nodes = new Map<string, HierarchyNode>();

  const visit = (node: HierarchyNode) => {
    const known = nodes.get(node.id);
    if (!known) nodes.set(node.id, { ...node, children: [] });
    else known.parent_id ??= node.parent_id;
    node.children.forEach(visit);
  };

  for (const tree of trees) tree.data.forEach(visit);

  const isOwnAncestor = (node: HierarchyNode) => {
    const seen = new Set<string>();
    let id = node.parent_id;
    while (id && !seen.has(id)) {
      if (id === node.id) return true;
      seen.add(id);
      id = nodes.get(id)?.parent_id ?? null;
    }
    return false;
  };

  const roots: HierarchyNode[] = [];
  for (const node of nodes.values()) {
    const parent = node.parent_id ? nodes.get(node.parent_id) : undefined;
    if (parent && !isOwnAncestor(node)) parent.children.push(node);
    else roots.push(node);
  }

  return sortTree(roots);
}

export function getAllCircuitIds(roots: ReadonlyArray<HierarchyNode>): string[] {
  return roots.flatMap(collectIdsFromNode);
}

/**
 * Counts all sub_circuits under the given node, deeply.
 *
 * @param node The node whose descendants you want to count.
 * @returns Total number of descendant sub_circuits.
 */
export type ICircuitEnriched = ICircuit & { sub_circuits: Array<ICircuitEnriched> };

export function countDeepSubCircuits(node: ICircuitEnriched): number {
  if (!node.sub_circuits || node.sub_circuits.length === 0) {
    return 0;
  }

  // Count direct children + their descendants
  return node.sub_circuits.reduce((sum, child) => sum + 1 + countDeepSubCircuits(child), 0);
}

export function findNodeInTree(
  roots: ReadonlyArray<HierarchyNode>,
  targetId: string
): HierarchyNode | null {
  for (const node of roots) {
    if (node.id === targetId) return node;
    const found = findNodeInTree(node.children, targetId);
    if (found) return found;
  }
  return null;
}

export function filterAndEnrichTree(
  nodes: HierarchyNode[],
  filteredIds: Set<string>,
  fullById: Record<string, ICircuit & { sub_circuits: ICircuit; children: ICircuit }>
): HierarchyOutputNode[];
export function filterAndEnrichTree(
  nodes: HierarchyNode[],
  filteredIds: Set<string>,
  fullById: Record<string, ICircuit>
): HierarchyOutputNode[];
export function filterAndEnrichTree<T extends ICircuit>(
  nodes: HierarchyNode[],
  filteredIds: Set<string>,
  fullById: Record<string, T>
): HierarchyOutputNode[] {
  return nodes
    .map((node) => {
      const keptChildren = filterAndEnrichTree(node.children, filteredIds, fullById);
      const isFiltered = filteredIds.has(node.id);
      const keep = isFiltered || keptChildren.length > 0;

      if (!keep) return null;

      const enriched = fullById[node.id] ?? {};
      const { children: ignored1, sub_circuits: ignored2, ...enrichedSansKids } = enriched as any;
      const { children: ignored3, ...baseSansKids } = node;

      return {
        ...baseSansKids,
        ...enrichedSansKids,
        isFiltered,
        sub_circuits: keptChildren,
      };
    })
    .filter((x): x is HierarchyOutputNode => x !== null);
}

export interface IDerivedFromGroup {
  derivationType: TDerivationType;
  circuit: ICircuit;
}

export interface IDerivedGroup {
  derivationType: TDerivationType;
  circuits: HierarchyOutputNode[];
}

export function relatedCircuitsOf(
  trees: ReadonlyArray<HierarchyTreeResponse>,
  fullById: Record<string, ICircuit>,
  entityId: string
): { derivedFrom: IDerivedFromGroup[]; derived: IDerivedGroup[] } {
  const derivedFrom: IDerivedFromGroup[] = [];
  const derived: IDerivedGroup[] = [];

  for (const { derivation_type: derivationType, data } of trees) {
    const node = findNodeInTree(data, entityId);
    if (!node) continue;

    const parent = node.parent_id ? fullById[node.parent_id] : undefined;
    if (parent) derivedFrom.push({ derivationType, circuit: parent });

    if (node.children.length > 0) {
      const circuits = filterAndEnrichTree([node], new Set(collectIdsFromNode(node)), fullById);
      derived.push({ derivationType, circuits });
    }
  }

  return { derivedFrom, derived };
}

export function collectIdsFromNode(root: HierarchyNode): string[] {
  const acc: string[] = [];
  const dfs = (n: HierarchyNode) => {
    acc.push(n.id);
    for (const c of n.children) dfs(c);
  };
  dfs(root);
  return acc;
}

export function buildFilteredHierarchyTree(
  roots: HierarchyNode[],
  result: EntityCoreResponse<ICircuit>,
  filteredResult: EntityCoreResponse<ICircuit>
): HierarchyOutputNode[] {
  const fullById = keyBy(result.data, 'id') as Record<
    string,
    ICircuit & { sub_circuits: ICircuit; children: ICircuit }
  >;

  const filteredIds = new Set(filteredResult.data.map((c) => c.id));
  const filteredTree = filterAndEnrichTree(roots, filteredIds, fullById);

  return filteredTree;
}

/** Navy icons in circuit rows, except the Visibility and Project badges. */
const NAVY_ROW_ICONS =
  '[&_.ag-cell:not([col-id=visibility]):not([col-id=projectOwnership])_svg]:text-primary-8!';

/** Per-row class for the circuit listing: highlight filtered-in rows, dim filtered-out hierarchy rows. */
export function circuitListingRowClass(
  record: ICircuit,
  view: TCircuitRepresentationView | null
): string {
  if ('isFiltered' in record && (record as { isFiltered?: boolean }).isFiltered) {
    return `filtered-in ${NAVY_ROW_ICONS}`;
  }
  if (view === CircuitRepresentationView.Hierarchy) {
    return 'filtered-out [&_.ag-cell]:bg-background! [&_.ag-cell]:text-neutral-4!';
  }
  return NAVY_ROW_ICONS;
}
