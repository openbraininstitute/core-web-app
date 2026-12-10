import { describe, expect, it } from 'vitest';

import { makeIntentKeys } from '@/features/payments/hooks';

describe('makeIntentKeys', () => {
  it('reuses the key for a retried intent and makes a new one after reset or a new intent', () => {
    const fresh = ['key-1', 'key-2', 'key-3'];
    const keys = makeIntentKeys(() => fresh.shift() ?? 'none');

    expect(keys.keyFor('quote-a')).toBe('key-1');
    expect(keys.keyFor('quote-a')).toBe('key-1');
    expect(keys.keyFor('quote-b')).toBe('key-2');
    keys.reset();
    expect(keys.keyFor('quote-b')).toBe('key-3');
  });
});
