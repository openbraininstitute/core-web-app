import { describe, expect, it } from 'vitest';

import { DerivationTypeDictionary } from '@/api/entitycore/types/entities/derivation';
import { mergeHierarchyTrees, relatedCircuitsOf } from '@/ui/segments/explore/circuit/helpers';

import type { ICircuit } from '@/api/entitycore/types/entities/circuit';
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

describe('relatedCircuitsOf', () => {
  const merged = mergeHierarchyTrees([
    tree(DerivationTypeDictionary.CircuitExtraction, [
      node('A', null, [node('B', 'A', [node('E', 'B')])]),
      node('C'),
      node('D'),
    ]),
    tree(DerivationTypeDictionary.CircuitCustomization, [
      node('A'),
      node('B', null, [node('C', 'B'), node('D', 'B')]),
      node('E'),
    ]),
  ]);
  const fullById = Object.fromEntries(
    ['A', 'B', 'C', 'D', 'E'].map((id) => [id, { id, name: id } as ICircuit])
  );

  it('gives the circuit it was derived from, with the type of that link', () => {
    const { derivedFrom } = relatedCircuitsOf(merged, fullById, 'B');

    expect(derivedFrom?.derivationType).toBe(DerivationTypeDictionary.CircuitExtraction);
    expect(derivedFrom?.circuit.id).toBe('A');
    expect(derivedFrom?.circuit).not.toHaveProperty('sub_circuits');
  });

  it('groups the derived circuits by type, extraction included', () => {
    const { derived } = relatedCircuitsOf(merged, fullById, 'B');

    expect(
      derived.map((group) => ({
        type: group.derivationType,
        children: group.circuits[0].sub_circuits.map((c) => c.id),
      }))
    ).toEqual([
      { type: DerivationTypeDictionary.CircuitExtraction, children: ['E'] },
      { type: DerivationTypeDictionary.CircuitCustomization, children: ['C', 'D'] },
    ]);
  });

  it('keeps each group to its own derivation type at every level', () => {
    const { derived } = relatedCircuitsOf(merged, fullById, 'A');

    expect(derived.map((group) => group.derivationType)).toEqual([
      DerivationTypeDictionary.CircuitExtraction,
    ]);
    const [b] = derived[0].circuits[0].sub_circuits;
    expect(b.id).toBe('B');
    expect(b.sub_circuits.map((c) => c.id)).toEqual(['E']);
  });

  it('gives nothing for a root without children or an unknown circuit', () => {
    expect(relatedCircuitsOf(merged, fullById, 'E').derivedFrom?.circuit.id).toBe('B');
    expect(relatedCircuitsOf(merged, fullById, 'A').derivedFrom).toBeUndefined();
    expect(relatedCircuitsOf(merged, fullById, 'missing')).toEqual({
      derivedFrom: undefined,
      derived: [],
    });
  });
});
