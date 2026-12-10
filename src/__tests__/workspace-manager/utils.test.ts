import { describe, expect, it } from 'vitest';

import { idempotencyKey } from '@/api/workspace-manager/utils';

describe('idempotencyKey', () => {
  it('is a UUIDv7 that starts with the time', () => {
    const now = Date.UTC(2026, 11, 10);
    const key = idempotencyKey(now);
    expect(key).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(Number.parseInt(key.replace(/-/g, '').slice(0, 12), 16)).toBe(now);
  });

  it('differs on every call', () => {
    expect(idempotencyKey()).not.toBe(idempotencyKey());
  });
});
