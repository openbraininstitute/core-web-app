import { expect, it } from 'vitest';

import { LocationSchema } from '@/ui/segments/contribute/shared/schemas';

it('flags each missing coordinate when only some are set', () => {
  expect(LocationSchema.safeParse(null).success).toBe(true);
  expect(LocationSchema.safeParse({}).success).toBe(true);
  expect(LocationSchema.safeParse({ x: null, y: null, z: null }).success).toBe(true);
  expect(LocationSchema.safeParse({ x: 1, y: 2, z: 3 }).success).toBe(true);
  const partial = LocationSchema.safeParse({ x: 1 });
  expect(partial.success).toBe(false);
  expect(partial.error?.issues.map((i) => [i.path.join('.'), i.message])).toEqual([
    ['y', 'All coordinates (x, y, z) are required if one is provided'],
    ['z', 'All coordinates (x, y, z) are required if one is provided'],
  ]);
  expect(
    LocationSchema.safeParse({ x: 1, y: Number.NaN, z: 3 }).error?.issues.map((i) =>
      i.path.join('.')
    )
  ).toEqual(['y']);
});
