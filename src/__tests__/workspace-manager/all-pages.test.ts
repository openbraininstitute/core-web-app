import { describe, expect, it, vi } from 'vitest';

import { allPages, PAGE_LIMIT } from '@/api/workspace-manager/utils';

type TNumberPage = {
  items: number[];
  pageInfo: { hasNextPage: boolean; limit: number; offset: number };
  totalCount: number;
};

const page = (items: number[], hasNextPage: boolean): TNumberPage => ({
  items,
  pageInfo: { hasNextPage, limit: PAGE_LIMIT, offset: 0 },
  totalCount: 250,
});

describe('allPages', () => {
  it('reads pages by offset until the last one and merges their items', async () => {
    const read = vi
      .fn<(p: { offset: number; limit: number }) => Promise<TNumberPage>>()
      .mockResolvedValueOnce(page([1, 2], true))
      .mockResolvedValueOnce(page([3, 4], true))
      .mockResolvedValueOnce(page([5], false));

    const result = await allPages(read);

    expect(result.items).toEqual([1, 2, 3, 4, 5]);
    expect(result.totalCount).toBe(250);
    expect(read.mock.calls.map(([p]) => p)).toEqual([
      { offset: 0, limit: PAGE_LIMIT },
      { offset: PAGE_LIMIT, limit: PAGE_LIMIT },
      { offset: 2 * PAGE_LIMIT, limit: PAGE_LIMIT },
    ]);
  });

  it('makes one request when the first page is the last', async () => {
    const read = vi
      .fn<(p: { offset: number; limit: number }) => Promise<TNumberPage>>()
      .mockResolvedValue(page([1], false));
    expect((await allPages(read)).items).toEqual([1]);
    expect(read).toHaveBeenCalledTimes(1);
  });
});
