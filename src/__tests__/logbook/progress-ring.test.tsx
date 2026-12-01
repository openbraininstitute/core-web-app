import { cleanup, render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { ProgressRing } from '@/features/logbook/elements/progress-ring';

const ring = (percent: number, failed = false) => {
  render(<ProgressRing progress={{ percent, failed }} label="Uploading rate.png" />);
  return screen.getByRole('progressbar', { name: 'Uploading rate.png' });
};

test('the ring shows the percent sent, 0 to 100', () => {
  const bar = ring(42);
  expect(bar.getAttribute('aria-valuenow')).toBe('42');
  expect(bar.getAttribute('aria-valuemin')).toBe('0');
  expect(bar.getAttribute('aria-valuemax')).toBe('100');
  expect(bar.textContent).toBe('42%');
});

test('at 100 the ring says done; a failed upload says failed', () => {
  expect(ring(100).getAttribute('aria-valuetext')).toBe('done');
  cleanup();
  const failed = ring(30, true);
  expect(failed.getAttribute('aria-valuetext')).toBe('failed');
  expect(failed.textContent).toBe('');
});
