import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { EntityTypeDict } from '@/api/entitycore/types/entity-type';
import { useModelQuery } from '@/features/scan-config/components/atoms';

import type { ReactNode } from 'react';

const mocks = vi.hoisted(() => ({
  getEntity: vi.fn(),
  getEModel: vi.fn(),
}));

vi.mock('@/api/entitycore/queries/general/entity', () => ({ getEntity: mocks.getEntity }));
vi.mock('@/api/entitycore/queries/model/e-model', () => ({ getEModel: mocks.getEModel }));

const context = { virtualLabId: 'vlab', projectId: 'proj' };

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('useModelQuery', () => {
  it('loads an e-model, the entity the e-model workflows start from', async () => {
    const emodel = { id: 'emodel-1', type: EntityTypeDict.Emodel, name: 'An e-model' };
    mocks.getEntity.mockResolvedValue({ id: 'emodel-1', type: EntityTypeDict.Emodel });
    mocks.getEModel.mockResolvedValue(emodel);

    const { result } = renderHook(() => useModelQuery({ id: 'emodel-1', context }), { wrapper });

    await waitFor(() => expect(result.current.entity).toEqual(emodel));
    expect(result.current.error).toBeNull();
    expect(mocks.getEModel).toHaveBeenCalledWith({ id: 'emodel-1', context });
  });
});
