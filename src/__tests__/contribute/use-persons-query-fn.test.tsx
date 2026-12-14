import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getOrCreateOwnPerson, getPersons } from '@/api/entitycore/queries/general/person-agent';
import { usePersonsQueryFn } from '@/ui/segments/contribute/shared/hooks';

import type { ReactNode } from 'react';
import type { IPerson } from '@/api/entitycore/types/shared/global';
import type { EntityCoreResponse } from '@/api/entitycore/types/shared/response';

vi.mock('@/api/entitycore/queries/general/person-agent', () => ({
  getOrCreateOwnPerson: vi.fn(),
  getPersons: vi.fn(),
}));
vi.mock('@/utils/logger', () => ({ logError: vi.fn() }));

const ownPerson = { id: 'own', pref_label: 'Jane Smith' } as IPerson;
const persons = {
  data: [ownPerson],
  pagination: { page: 1, page_size: 10, total_items: 1 },
} as EntityCoreResponse<IPerson>;
const firstPage = { filters: { page: 1, page_size: 10 } };

function renderPersonsQueryFn() {
  const client = new QueryClient();
  return renderHook(() => usePersonsQueryFn(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}

beforeEach(() => {
  vi.mocked(getOrCreateOwnPerson).mockReset();
  vi.mocked(getPersons).mockReset().mockResolvedValue(persons);
});

describe('usePersonsQueryFn', () => {
  it('loads the people only after the own person request has finished', async () => {
    const ownPersonRequest = Promise.withResolvers<IPerson>();
    vi.mocked(getOrCreateOwnPerson).mockReturnValue(ownPersonRequest.promise);
    const { result } = renderPersonsQueryFn();

    const loading = result.current(firstPage);
    await vi.waitFor(() => expect(getOrCreateOwnPerson).toHaveBeenCalledOnce());
    expect(getPersons).not.toHaveBeenCalled();

    ownPersonRequest.resolve(ownPerson);
    await expect(loading).resolves.toBe(persons);
    expect(getPersons).toHaveBeenCalledWith(firstPage);
  });

  it('asks for the own person once, not on every search or page', async () => {
    vi.mocked(getOrCreateOwnPerson).mockResolvedValue(ownPerson);
    const { result } = renderPersonsQueryFn();

    await result.current(firstPage);
    await result.current({ filters: { page: 2, page_size: 10 } });
    await result.current({ filters: { page: 1, page_size: 10, pref_label: 'Jane Smith' } });

    expect(getOrCreateOwnPerson).toHaveBeenCalledOnce();
    expect(getPersons).toHaveBeenCalledTimes(3);
  });

  it('still loads the people when the own person request fails, and does not retry it', async () => {
    vi.mocked(getOrCreateOwnPerson).mockRejectedValue(new Error('Not Found'));
    const { result } = renderPersonsQueryFn();

    await expect(result.current(firstPage)).resolves.toBe(persons);
    await expect(result.current(firstPage)).resolves.toBe(persons);

    expect(getOrCreateOwnPerson).toHaveBeenCalledOnce();
  });

  it('keeps the same function across renders', () => {
    const { result, rerender } = renderPersonsQueryFn();
    const first = result.current;

    rerender();

    expect(result.current).toBe(first);
  });
});
