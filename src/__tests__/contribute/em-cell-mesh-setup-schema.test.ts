import { describe, expect, it } from 'vitest';

import { SetupSchema } from '@/ui/segments/contribute/em-cell-mesh/schema';

const valid = {
  name: 'mesh',
  description: 'a mesh',
  brain_region_id: '4f8a1f6e-2b1c-4d3e-9a7b-1c2d3e4f5a6b',
  experiment_date: '2026-11-30',
  em_dense_reconstruction_dataset_id: '7d2c9b1a-3e4f-4a5b-8c6d-9e0f1a2b3c4d',
  dense_reconstruction_cell_id: '864691135572735468',
  release_version: 1,
  level_of_detail: 0,
  generation_method: 'marching_cubes',
  mesh_type: 'static',
};

describe('em cell mesh SetupSchema', () => {
  it('accepts a setup with every field entitycore requires', () => {
    expect(SetupSchema.safeParse(valid).success).toBe(true);
  });

  it('keeps a cell id above the safe integer range exact', () => {
    expect(SetupSchema.parse(valid).dense_reconstruction_cell_id).toBe('864691135572735468');
  });

  it.each(['1.5', '-3', 'abc'])('rejects the cell id %s', (id) => {
    expect(SetupSchema.safeParse({ ...valid, dense_reconstruction_cell_id: id }).success).toBe(
      false
    );
  });

  it.each([
    'release_version',
    'level_of_detail',
    'mesh_type',
    'dense_reconstruction_cell_id',
    'em_dense_reconstruction_dataset_id',
  ])('rejects a setup without %s', (field) => {
    const result = SetupSchema.safeParse({ ...valid, [field]: undefined });
    expect(result.success).toBe(false);
  });

  it.each([
    'release_version',
    'level_of_detail',
    'dense_reconstruction_cell_id',
  ])('rejects a cleared %s instead of sending 0', (field) => {
    expect(SetupSchema.safeParse({ ...valid, [field]: null }).success).toBe(false);
  });
});
