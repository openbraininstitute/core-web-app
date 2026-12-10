import { QueryClient } from '@tanstack/react-query';
import { beforeEach, expect, test, vi } from 'vitest';

import { getEntityByRoute } from '@/api/entitycore/queries/general/entity';
import { ApiError } from '@/api/error';
import { cardTypeOf, entityQuery } from '@/features/logbook/api/entities';

vi.mock('@/api/entitycore/queries/general/entity', () => ({ getEntityByRoute: vi.fn() }));

const PROJECT = { virtualLabId: 'vl', projectId: 'p' };
const ID = '3f2a8c1e-0b9d-4c6e-9a7f-1d2e3f4a5b6c';
const read = vi.mocked(getEntityByRoute);
const routesAsked = () => read.mock.calls.map(([args]) => args.route);
const fetchCard = (type: string) =>
  new QueryClient().fetchQuery({ ...entityQuery(type, ID, PROJECT), retry: false });

beforeEach(() => read.mockReset());

test('an entity card asks EntityCore only for a real id, never a path from the page text', () => {
  expect(entityQuery('circuit', ID, PROJECT).enabled).toBe(true);
  expect(entityQuery('circuit', '../../logbook/v1/research/x?a=', PROJECT).enabled).toBe(false);
  expect(entityQuery('circuit', '', PROJECT).enabled).toBe(false);
});

test('a simulation card reads the simulation, with one request', async () => {
  read.mockResolvedValueOnce({ id: ID, name: 'run', type: 'simulation' });
  const entity = await fetchCard('simulation');
  expect(routesAsked()).toEqual(['simulation']);
  expect(cardTypeOf('simulation', entity)).toBe('simulation');
});

test('an old simulation card that holds a result id falls back to the result', async () => {
  read
    .mockRejectedValueOnce(new ApiError('not found', { status: 404 }))
    .mockResolvedValueOnce({ id: ID, name: 'output' });
  const entity = await fetchCard('simulation');
  expect(routesAsked()).toEqual(['simulation', 'simulation-result']);
  expect(entity.type).toBe('simulation_result');
  expect(cardTypeOf('simulation', entity)).toBe('simulation_result');
});

test.each([
  ['refused', new ApiError('forbidden', { status: 403 })],
  ['down', new ApiError('unavailable', { status: 503 })],
])('a simulation card EntityCore %s is not read as a result', async (_, error) => {
  read.mockRejectedValueOnce(error);
  await expect(fetchCard('simulation')).rejects.toBe(error);
  expect(routesAsked()).toEqual(['simulation']);
});

test('a result card and a missing one get no second try', async () => {
  const missing = new ApiError('not found', { status: 404 });
  read.mockRejectedValueOnce(missing);
  await expect(fetchCard('simulation_result')).rejects.toBe(missing);
  expect(routesAsked()).toEqual(['simulation-result']);
});

test('a card keeps its saved type until it loads, and when the entity is of another type', () => {
  expect(cardTypeOf('simulation', undefined)).toBe('simulation');
  expect(cardTypeOf('circuit', { id: ID, name: 'x', type: 'simulation_result' })).toBe('circuit');
});
