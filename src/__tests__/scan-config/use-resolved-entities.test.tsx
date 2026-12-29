import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { retrieveEntities } from '@/entity-configuration/domain/requests';
import { useResolvedModelIdentifierEntities } from '@/features/scan-config/components/ui-elements/model-identifier-multiple/use-resolved-entities';
import { ScanConfigFromIdType } from '@/features/scan-config/workflow/scan-config-from-id-type';

import type { ReactNode } from 'react';
import type { EntityCoreIdentifiableNamed } from '@/api/entitycore/types/shared/global';
import type { TFromIdRef } from '@/features/scan-config/helpers';
import type { TWorkflowSessionSelectionRef } from '@/features/scan-config/workflow/workflow-session-selection';

vi.mock('@/entity-configuration/domain/requests', () => ({ retrieveEntities: vi.fn() }));

const { CircuitFromID, MEModelFromID } = ScanConfigFromIdType;
const { Circuit, Memodel, SmallMicrocircuit } = ExtendedEntitiesTypeDict;
const context = { virtualLabId: 'lab', projectId: 'project' };
const uuid = (n: number) => `0198f7f5-3bd0-7a2a-9c6f-${String(n).padStart(12, '0')}`;
const named = (id: string) => ({ id, name: `name of ${id}` }) as EntityCoreIdentifiableNamed;
const circuit = (n: number) => ({ type: CircuitFromID, id_str: uuid(n) });

function resolve(initialRefs: TFromIdRef[], sessionRefs?: TWorkflowSessionSelectionRef[]) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(
    ({ refs }) => useResolvedModelIdentifierEntities({ refs, sessionRefs, context }),
    { wrapper, initialProps: { refs: initialRefs } }
  );
}

beforeEach(() => {
  vi.mocked(retrieveEntities)
    .mockReset()
    .mockImplementation(async ({ ids }) => ids.map(named));
});

describe('useResolvedModelIdentifierEntities', () => {
  it('loads the entities by type and keeps the order of the config', async () => {
    const refs = [circuit(2), { type: MEModelFromID, id_str: uuid(9) }, circuit(1)];
    const { result } = resolve(refs);

    expect(result.current.pendingIds).toEqual(new Set([uuid(1), uuid(2), uuid(9)]));
    await waitFor(() => expect(result.current.entities).toHaveLength(3));

    expect(result.current.entities.map(({ id, entityType }) => [id, entityType])).toEqual([
      [uuid(2), Circuit],
      [uuid(9), Memodel],
      [uuid(1), Circuit],
    ]);
    expect(result.current.pendingIds.size).toBe(0);
    expect(retrieveEntities).toHaveBeenCalledTimes(2);
  });

  it('asks for at most 20 entities at a time', async () => {
    const { result } = resolve(Array.from({ length: 45 }, (_, i) => circuit(i)));

    await waitFor(() => expect(result.current.entities).toHaveLength(45));
    expect(vi.mocked(retrieveEntities).mock.calls.map(([{ ids }]) => ids.length)).toEqual([
      20, 20, 5,
    ]);
  });

  it('loads an entity as the type it was browsed under', async () => {
    const { result } = resolve([circuit(1)], [{ type: SmallMicrocircuit, id: uuid(1) }]);

    await waitFor(() => expect(result.current.entities).toHaveLength(1));
    expect(result.current.entities[0].entityType).toBe(SmallMicrocircuit);
  });

  it('keeps showing what it has while one more loads, and drops what was removed', async () => {
    const first = [circuit(1), circuit(2)];
    const { result, rerender } = resolve(first);
    await waitFor(() => expect(result.current.entities).toHaveLength(2));

    rerender({ refs: [circuit(1), circuit(3)] });

    expect(result.current.entities.map(({ id }) => id)).toEqual([uuid(1)]);
    expect(result.current.pendingIds).toEqual(new Set([uuid(3)]));
    await waitFor(() => expect(result.current.entities).toHaveLength(2));
  });

  it('stops waiting for an entity that fails or has an unknown type', async () => {
    vi.mocked(retrieveEntities).mockRejectedValue(new Error('server error'));
    const { result } = resolve([circuit(1), { type: 'UnknownFromID', id_str: uuid(2) }]);

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.entities).toEqual([]);
    expect(result.current.pendingIds.size).toBe(0);
  });
});
