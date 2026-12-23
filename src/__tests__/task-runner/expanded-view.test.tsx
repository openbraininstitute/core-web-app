import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { getParamLabel, getParamTitle } from '@/features/task-runner/expanded-view';

describe('scan parameter names', () => {
  it('labels a parameter by the last part of its path', () => {
    expect(getParamLabel('initialize.random_seed')).toBe('Random seed');
  });

  it('keeps the micro sign of a name the user gave an entry', () => {
    render(getParamTitle('stimuli.Soma 5µm.amplitude'));

    expect(screen.getByText('Soma 5 µm')).toBeDefined();
    expect(screen.getByText('Amplitude')).toBeDefined();
  });
});
