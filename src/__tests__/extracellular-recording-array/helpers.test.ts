import { describe, expect, it } from 'vitest';

import { visibleElectrodeIds } from '@/features/entities/extracellular-recording-array/helpers';

const electrodes = [{ id: 'Electrode 0' }, { id: 'Electrode 1' }, { id: 'Electrode 2' }];

describe('visibleElectrodeIds', () => {
  it('shows every electrode when none is hidden', () => {
    expect(visibleElectrodeIds(electrodes, new Set())).toEqual([
      'Electrode 0',
      'Electrode 1',
      'Electrode 2',
    ]);
  });

  it('leaves out the hidden electrodes', () => {
    expect(visibleElectrodeIds(electrodes, new Set(['Electrode 1']))).toEqual([
      'Electrode 0',
      'Electrode 2',
    ]);
  });

  it('shows nothing before the electrodes load', () => {
    expect(visibleElectrodeIds([], new Set())).toEqual([]);
  });
});
