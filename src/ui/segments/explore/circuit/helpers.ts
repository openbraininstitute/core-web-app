import { keyBy } from 'es-toolkit/compat';
import { atom } from 'jotai';
import { atomWithReset } from 'jotai/utils';

import { CIRCUIT_HIERARCHY_DERIVATION_TYPES } from '@/api/entitycore/types/entities/derivation';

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

export interface IMergedHierarchyNode extends Omit<HierarchyNode, 'children'> {
  derivation_type: TDerivationType | null;
  children: IMergedHierarchyNode[];
}

const byNameThenId = (
  a: HierarchyNode | IMergedHierarchyNode,
  b: HierarchyNode | IMergedHierarchyNode
) => (a.name ?? '').localeCompare(b.name ?? '') || a.id.localeCompare(b.id);

function sortTree(nodes: IMergedHierarchyNode[]): IMergedHierarchyNode[] {
  nodes.sort(byNameThenId);
  for (const node of nodes) sortTree(node.children);
  return nodes;
}

export function mergeHierarchyTrees(
  trees: ReadonlyArray<HierarchyTreeResponse>
): IMergedHierarchyNode[] {
  const nodes = new Map<string, IMergedHierarchyNode>();

  const visit = (node: HierarchyNode, derivationType: TDerivationType) => {
    const known = nodes.get(node.id);
    if (!known) {
      const { children: _children, ...rest } = node;
      nodes.set(node.id, {
        ...rest,
        derivation_type: node.parent_id ? derivationType : null,
        children: [],
      });
    } else if (!known.parent_id && node.parent_id) {
      known.parent_id = node.parent_id;
      known.derivation_type = derivationType;
    }
    for (const child of node.children) visit(child, derivationType);
  };

  for (const tree of trees) {
    for (const root of tree.data) visit(root, tree.derivation_type);
  }

  const isOwnAncestor = (node: IMergedHierarchyNode) => {
    const seen = new Set<string>();
    let id = node.parent_id;
    while (id && !seen.has(id)) {
      if (id === node.id) return true;
      seen.add(id);
      id = nodes.get(id)?.parent_id ?? null;
    }
    return false;
  };

  const roots: IMergedHierarchyNode[] = [];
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

type TTreeNode<T> = { id: string; children: T[] };

export function findNodeInTree<T extends TTreeNode<T>>(roots: T[], targetId: string): T | null {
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

function keepDerivationType(
  node: IMergedHierarchyNode,
  derivationType: TDerivationType
): IMergedHierarchyNode {
  return {
    ...node,
    children: node.children
      .filter((child) => child.derivation_type === derivationType)
      .map((child) => keepDerivationType(child, derivationType)),
  };
}

export function relatedCircuitsOf(
  tree: IMergedHierarchyNode[],
  fullById: Record<string, ICircuit>,
  entityId: string
): { derivedFrom: IDerivedFromGroup | undefined; derived: IDerivedGroup[] } {
  const node = findNodeInTree(tree, entityId);
  if (!node) return { derivedFrom: undefined, derived: [] };

  const parentCircuit = node.parent_id ? fullById[node.parent_id] : undefined;
  const derivedFrom =
    parentCircuit && node.derivation_type
      ? { derivationType: node.derivation_type, circuit: parentCircuit }
      : undefined;

  const derived = CIRCUIT_HIERARCHY_DERIVATION_TYPES.map((derivationType) => ({
    derivationType,
    branch: keepDerivationType(node, derivationType),
  }))
    .filter(({ branch }) => branch.children.length > 0)
    .map(({ derivationType, branch }) => ({
      derivationType,
      circuits: filterAndEnrichTree([branch], new Set(collectIdsFromNode(branch)), fullById),
    }));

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
