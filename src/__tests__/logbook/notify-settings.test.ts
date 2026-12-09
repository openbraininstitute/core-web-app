import { renderHook } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';

import { storageKeyOf } from '@/features/logbook/helpers';
import { ToastSource } from '@/features/logbook/types';

const KEY = storageKeyOf('notify', 'settings');

afterEach(() => localStorage.removeItem(KEY));

test('settings saved before "Other pages" existed keep their values and get it turned on', async () => {
  const saved = { toasts: false, from: ToastSource.Mine, highlights: true, flags: false };
  localStorage.setItem(KEY, JSON.stringify(saved));
  vi.resetModules();
  const { useNotifySettings } = await import('@/features/logbook/log/notify-settings');
  const { result } = renderHook(() => useNotifySettings());
  expect(result.current[0]).toEqual({ ...saved, otherPages: true });
});
