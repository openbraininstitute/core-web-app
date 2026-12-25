import { expect, it } from 'vitest';

const wrongType: number = 'the type check must fail here';

it('fails on purpose to prove the merge gate', () => {
  expect(wrongType).toBe(1);
});
