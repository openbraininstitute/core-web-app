import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  measuresOf,
  toStoredTree,
  unpackBrain,
} from '@/features/brain-atlas-viewer/load/stored-brain';
import { storedBrainOf } from '@/features/brain-atlas-viewer/stored-brains';
import { SPECIES_IMAGE_MAP, SPECIES_TAXONOMY_IDS } from '@/features/brain-region-hierarchy/types';

import type { IBrainRegionHierarchy } from '@/api/entitycore/types/entities/brain-region';

const PUBLIC = join(process.cwd(), 'public');
const DIRECTORY = 'images/species-brains';
const GLB = 'glTF';

const read = (file: string) => Uint8Array.from(readFileSync(join(PUBLIC, file))).buffer;

const ROOT = {
  id: 'root',
  name: 'brain',
  acronym: 'brain',
  color_hex_triplet: 'FFFFFF',
  annotation_value: 1,
  children: [],
} as unknown as IBrainRegionHierarchy;

describe('stored brains', () => {
  it.each(readdirSync(join(PUBLIC, DIRECTORY)))('%s holds a mesh for each of its parts', (name) => {
    const { shell, regions, meshes } = unpackBrain(read(`${DIRECTORY}/${name}`));
    const starts = [shell, ...regions].map(({ start, size }) => {
      expect(start + size).toBeLessThanOrEqual(meshes.byteLength);
      return new TextDecoder().decode(new Uint8Array(meshes, start, 4));
    });
    expect(new Set(starts)).toEqual(new Set([GLB]));
    expect(new Set(regions.map(({ id }) => id)).size).toBe(regions.length);
    expect(regions.every(({ volume }) => volume > 0)).toBe(true);
  });

  it.each(Object.keys(SPECIES_IMAGE_MAP))('has a brain for %s, which had only a picture', (id) => {
    const stored = storedBrainOf({ species: { taxonomyId: id } });
    expect(read(stored?.file ?? '').byteLength).toBeGreaterThan(0);
  });

  it("gives way to the server's atlas", () => {
    const species = { taxonomyId: SPECIES_TAXONOMY_IDS.FELIS_CATUS };
    expect(storedBrainOf({ atlasId: 'atlas', species })).toBeNull();
    expect(
      storedBrainOf({ species: { taxonomyId: SPECIES_TAXONOMY_IDS.MUS_MUSCULUS } })
    ).toBeNull();
  });

  it("puts the parts under the species' own root region", () => {
    const brain = unpackBrain(read(`${DIRECTORY}/xenopus-laevis.brain`));
    const tree = toStoredTree(ROOT, brain);
    expect(tree.id).toBe('root');
    expect(tree.children.map(({ name }) => name)).toContain('Optic tectum');
    expect(measuresOf(brain).size).toBe(tree.children.length);
  });
});
