import { describe, expect, it } from 'vitest';

import { DetailViewSectionsDict } from '@/entity-configuration/definitions/types';
import { ExtracellularRecordingArray } from '@/entity-configuration/domain/model/extracellular-recording-array';

describe('extracellular recording array detail sections', () => {
  it('opens on the overview only, which holds the 3D view', () => {
    expect(ExtracellularRecordingArray.detailViewSections).toEqual([
      DetailViewSectionsDict.Overview,
    ]);
  });
});
