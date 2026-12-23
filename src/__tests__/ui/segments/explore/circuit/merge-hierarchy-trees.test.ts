import { describe, expect, it } from 'vitest';

import { DerivationTypeDictionary } from '@/api/entitycore/types/entities/derivation';
import { mergeHierarchyTrees, relatedCircuitsOf } from '@/ui/segments/explore/circuit/helpers';

import type { ICircuit } from '@/api/entitycore/types/entities/circuit';
import type { TDerivationType } from '@/api/entitycore/types/entities/derivation';
import type { HierarchyNode, HierarchyTreeResponse } from '@/api/entitycore/types/shared/hierarchy';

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

const shape = (nodes: HierarchyNode[]): unknown =>
  nodes.map((n) => ({ id: n.id, children: shape(n.children) }));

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
        children: [
          { id: 'B', children: [{ id: 'D', children: [] }] },
          { id: 'C', children: [] },
        ],
      },
    ]);
  });

  it('gives a circuit with two parents one row, under its extraction parent', () => {
    const merged = mergeHierarchyTrees([
      tree(DerivationTypeDictionary.CircuitExtraction, [
        node('A', null, [node('X', 'A')]),
        node('B'),
      ]),
      tree(DerivationTypeDictionary.CircuitCustomization, [
        node('A'),
        node('B', null, [node('X', 'B')]),
      ]),
    ]);

    expect(shape(merged)).toEqual([
      { id: 'A', children: [{ id: 'X', children: [] }] },
      { id: 'B', children: [] },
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
  const trees = [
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
  ];
  const fullById = Object.fromEntries(
    ['A', 'B', 'C', 'D', 'E'].map((id) => [id, { id, name: id } as ICircuit])
  );

  it('gives the circuit it was derived from, with the type of that link', () => {
    const { derivedFrom } = relatedCircuitsOf(trees, fullById, 'B');

    expect(derivedFrom).toEqual([
      { derivationType: DerivationTypeDictionary.CircuitExtraction, circuit: fullById.A },
    ]);
  });

  it('keeps every parent of a circuit derived from two circuits', () => {
    const twoParents = [
      tree(DerivationTypeDictionary.CircuitExtraction, [
        node('A', null, [node('C', 'A')]),
        node('B'),
      ]),
      tree(DerivationTypeDictionary.CircuitCustomization, [
        node('A'),
        node('B', null, [node('C', 'B')]),
      ]),
    ];

    expect(relatedCircuitsOf(twoParents, fullById, 'C').derivedFrom).toEqual([
      { derivationType: DerivationTypeDictionary.CircuitExtraction, circuit: fullById.A },
      { derivationType: DerivationTypeDictionary.CircuitCustomization, circuit: fullById.B },
    ]);

    const { derived } = relatedCircuitsOf(twoParents, fullById, 'B');
    expect(derived.map((group) => group.derivationType)).toEqual([
      DerivationTypeDictionary.CircuitCustomization,
    ]);
    expect(derived[0].circuits[0].sub_circuits.map((c) => c.id)).toEqual(['C']);
  });

  it('groups the derived circuits by type, extraction included', () => {
    const { derived } = relatedCircuitsOf(trees, fullById, 'B');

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
    const { derived } = relatedCircuitsOf(trees, fullById, 'A');

    expect(derived.map((group) => group.derivationType)).toEqual([
      DerivationTypeDictionary.CircuitExtraction,
    ]);
    const [b] = derived[0].circuits[0].sub_circuits;
    expect(b.id).toBe('B');
    expect(b.sub_circuits.map((c) => c.id)).toEqual(['E']);
  });

  it('gives nothing for a root without children or an unknown circuit', () => {
    expect(relatedCircuitsOf(trees, fullById, 'E').derived).toEqual([]);
    expect(relatedCircuitsOf(trees, fullById, 'A').derivedFrom).toEqual([]);
    expect(relatedCircuitsOf(trees, fullById, 'missing')).toEqual({
      derivedFrom: [],
      derived: [],
    });
  });
});
