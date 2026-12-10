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
  it('reads the rest of the pages from totalCount and merges their items in order', async () => {
    const read = vi
      .fn<(p: { offset: number; limit: number }) => Promise<TNumberPage>>()
      .mockImplementation(async ({ offset }) =>
        offset === 0
          ? page([1, 2], true)
          : offset === PAGE_LIMIT
            ? page([3, 4], true)
            : page([5], false)
      );

    const result = await allPages(read);

    expect(result.items).toEqual([1, 2, 3, 4, 5]);
    expect(result.totalCount).toBe(250);
    expect(result.pageInfo.hasNextPage).toBe(false);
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
