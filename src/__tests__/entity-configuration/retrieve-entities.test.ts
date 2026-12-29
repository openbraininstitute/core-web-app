import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { retrieveEntities, retrieveEntity } from '@/entity-configuration/domain/requests';

import { queriesTo, seed } from './fake-entitycore';

import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';

vi.mock('@/api/entitycore/utils', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  entityCoreApi: async () => (await import('./fake-entitycore')).fakeEntityCoreApi,
}));

const ctx = { virtualLabId: 'lab', projectId: 'project' };
const type = ExtendedEntitiesTypeDict.CellMorphology;
const UNKNOWN = 'unknown_type' as TExtendedEntitiesTypeDict;

beforeEach(() => {
  const morphologies = Array.from({ length: 45 }, (_, i) => ({ id: `m-${i}` }));
  seed({ 'cell-morphology': morphologies });
});

describe('retrieveEntities', () => {
  it('loads each entity once, in requests of at most 20 ids', async () => {
    const ids = Array.from({ length: 45 }, (_, i) => `m-${i}`);

    const entities = await retrieveEntities({ type, ids: [...ids, 'm-1', 'm-2', ''], ctx });

    expect(entities.map(({ id }) => id).sort()).toEqual([...ids].sort());
    expect(queriesTo('cell-morphology').map((q) => (q.id__in as string[]).length)).toEqual([
      20, 20, 5,
    ]);
  });

  it('leaves out the ids that do not exist', async () => {
    const entities = await retrieveEntities({ type, ids: ['m-1', 'deleted'], ctx });

    expect(entities.map(({ id }) => id)).toEqual(['m-1']);
  });

  it('sends nothing when there is no id: an empty filter would return every entity', async () => {
    expect(await retrieveEntities({ type, ids: ['', ''], ctx })).toEqual([]);
    expect(queriesTo('cell-morphology')).toHaveLength(0);
  });

  it('refuses a type it does not know', async () => {
    await expect(retrieveEntities({ type: UNKNOWN, ids: ['m-1'], ctx })).rejects.toThrow(
      'Unsupported entity type: unknown_type'
    );
  });
});

describe('retrieveEntity', () => {
  it('returns the entity', async () => {
    expect(await retrieveEntity({ type, id: 'm-1', ctx })).toMatchObject({ id: 'm-1' });
  });

  it.each([
    ['a missing entity', type, 'deleted', 'Failed to fetch entity of type'],
    ['an unknown type', UNKNOWN, 'm-1', 'Unsupported entity type'],
    ['no id', type, '', 'Type and ID are required'],
  ])('names the problem for %s', async (_, entityType, id, message) => {
    await expect(retrieveEntity({ type: entityType, id, ctx })).rejects.toThrow(message);
  });
});
