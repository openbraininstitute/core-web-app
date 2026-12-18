import { describe, expect, it } from 'vitest';

import { DerivationTypeDictionary } from '@/api/entitycore/types/entities/derivation';
import { mergeHierarchyTrees } from '@/ui/segments/explore/circuit/helpers';

import type { TDerivationType } from '@/api/entitycore/types/entities/derivation';
import type { HierarchyNode, HierarchyTreeResponse } from '@/api/entitycore/types/shared/hierarchy';
import type { IMergedHierarchyNode } from '@/ui/segments/explore/circuit/helpers';

const node = (
  id: string,
  parentId: string | null = null,
  children: HierarchyNode[] = []
): HierarchyNode => ({
  id,
  name: id,
  parent_id: parentId,
  children,
  authorized_public: true,
  authorized_project_id: 'p',
});

const tree = (derivationType: TDerivationType, data: HierarchyNode[]): HierarchyTreeResponse => ({
  derivation_type: derivationType,
  data,
});

const shape = (nodes: IMergedHierarchyNode[]): unknown =>
  nodes.map((n) => ({ id: n.id, type: n.derivation_type, children: shape(n.children) }));

describe('mergeHierarchyTrees', () => {
  it('puts customized and simplified circuits under their parent, not as roots', () => {
    const merged = mergeHierarchyTrees([
      tree(DerivationTypeDictionary.CircuitExtraction, [
        node('A', null, [node('B', 'A')]),
        node('C'),
        node('D'),
      ]),
      tree(DerivationTypeDictionary.CircuitSimplification, [
        node('A', null, [node('C', 'A')]),
        node('B'),
        node('D'),
      ]),
      tree(DerivationTypeDictionary.CircuitCustomization, [
        node('A'),
        node('B', null, [node('D', 'B')]),
        node('C'),
      ]),
    ]);

    expect(shape(merged)).toEqual([
      {
        id: 'A',
        type: null,
        children: [
          {
            id: 'B',
            type: DerivationTypeDictionary.CircuitExtraction,
            children: [
              { id: 'D', type: DerivationTypeDictionary.CircuitCustomization, children: [] },
            ],
          },
          { id: 'C', type: DerivationTypeDictionary.CircuitSimplification, children: [] },
        ],
      },
    ]);
  });

  it('keeps a circuit whose parent is not readable as a root', () => {
    const merged = mergeHierarchyTrees([
      tree(DerivationTypeDictionary.CircuitRewiring, [node('A'), node('B')]),
    ]);

    expect(merged.map((n) => n.id)).toEqual(['A', 'B']);
  });

  it('keeps both circuits of a derivation cycle as roots instead of dropping them', () => {
    const merged = mergeHierarchyTrees([
      tree(DerivationTypeDictionary.CircuitExtraction, [node('A', null, [node('B', 'A')])]),
      tree(DerivationTypeDictionary.CircuitRewiring, [node('B', null, [node('A', 'B')])]),
    ]);

    expect(merged.map((n) => n.id)).toEqual(['A', 'B']);
  });
});
