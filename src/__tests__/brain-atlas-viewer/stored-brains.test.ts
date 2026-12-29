import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';

import { MeshoptDecoder } from 'meshoptimizer/decoder';
import { beforeAll, describe, expect, it } from 'vitest';

import { PART_BUDGET } from '@/features/brain-atlas-viewer/constants';
import { unpackBrain, unpackCells } from '@/features/brain-atlas-viewer/load/pack';
import { measuresOf, toStoredTree } from '@/features/brain-atlas-viewer/load/pack-file';
import { atlasFilesOf, brainOriginOf } from '@/features/brain-atlas-viewer/stored-brains';
import { SPECIES_IMAGE_MAP, SPECIES_TAXONOMY_IDS } from '@/features/brain-region-hierarchy/types';

import type { IBrainRegionHierarchy } from '@/api/entitycore/types/entities/brain-region';

const PUBLIC = join(process.cwd(), 'public');
const DIRECTORY = 'images/species-brains';
const MOUSE_ATLAS = 'd2fe7b47-257c-4068-9d15-ed12fd7d0510';
const BARE_FLY_ATLAS = 'cc15ae09-ba32-4596-aa8a-0f94d1fee82b';
const [Y, Z] = [1, 2];

const FILES = readdirSync(join(PUBLIC, DIRECTORY));
const read = (file: string) => Uint8Array.from(readFileSync(join(PUBLIC, file))).buffer;
const open = (name: string) => unpackBrain(read(`${DIRECTORY}/${name}`), MeshoptDecoder);

const ROOT = {
  id: 'root',
  name: 'brain',
  acronym: 'brain',
  color_hex_triplet: 'FFFFFF',
  annotation_value: 1,
  children: [],
} as unknown as IBrainRegionHierarchy;

describe('stored brains', () => {
  beforeAll(() => MeshoptDecoder.ready);

  it.each(FILES.filter((name) => name.endsWith('.brain')))('%s holds a finished brain', (name) => {
    const { shell, parts } = open(name);
    expect(new Set(parts.map(({ id }) => id)).size).toBe(parts.length);
    expect(parts.length).toBeLessThanOrEqual(PART_BUDGET.full.parts + 9);
    for (const { positions, indices, fine } of [shell, ...parts.map(({ surface }) => surface)]) {
      expect(fine).toBeGreaterThan(0);
      expect(fine).toBeLessThanOrEqual(indices.length);
      expect(indices.every((vertex) => vertex < positions.length / 3)).toBe(true);
      expect(positions.every((value) => Math.abs(value) < 1.05)).toBe(true);
    }
  });

  it.each(FILES.filter((name) => name.endsWith('.cells')))('%s holds cells', (name) => {
    const bytes = Uint8Array.from(gunzipSync(readFileSync(join(PUBLIC, DIRECTORY, name))));
    const { data, size, count } = unpackCells(bytes.buffer);
    expect(data.length).toBe(4 * size[0] * size[1] * size[2]);
    expect(count).toBeGreaterThan(0);
  });

  it.each(Object.keys(SPECIES_IMAGE_MAP))('has a brain for %s, which had only a picture', (id) => {
    const origin = brainOriginOf({ species: { taxonomyId: id } });
    expect(read(origin?.stored?.file ?? '').byteLength).toBeGreaterThan(0);
  });

  it("gives way to the server's atlas", () => {
    const species = { taxonomyId: SPECIES_TAXONOMY_IDS.FELIS_CATUS };
    expect(brainOriginOf({ atlasId: 'atlas', species })).toEqual({ atlasId: 'atlas' });
    expect(
      brainOriginOf({ species: { taxonomyId: SPECIES_TAXONOMY_IDS.MUS_MUSCULUS } })
    ).toBeNull();
  });

  it("shows the stored fly brain, with its areas, over the server's bare one", () => {
    const species = { taxonomyId: SPECIES_TAXONOMY_IDS.DROSOPHILA_MELANOGASTER };
    const origin = brainOriginOf({ atlasId: BARE_FLY_ATLAS, species });
    expect(origin?.atlasId).toBeUndefined();
    expect(brainOriginOf({ atlasId: 'a-newer-atlas', species })).toEqual({
      atlasId: 'a-newer-atlas',
    });

    const { parts } = open('drosophila-melanogaster.brain');
    const middleOf = (id: string, axis: number) => {
      const { positions = new Float32Array() } =
        parts.find((part) => part.id === id)?.surface ?? {};
      const values = positions.filter((_, i) => i % 3 === axis);
      return (Math.min(...values) + Math.max(...values)) / 2;
    };
    expect(parts).toHaveLength(48);
    expect(middleOf('SMP', Y)).toBeGreaterThan(middleOf('GNG', Y));
    expect(middleOf('AL', Z)).toBeGreaterThan(middleOf('CA', Z));
    expect(middleOf('AL', Y)).toBeLessThan(middleOf('aL', Y));
  });

  it.each([
    'homo-sapiens',
    'mus-musculus',
    'rattus-norvegicus',
  ])('gives the card of %s every part of the atlas in its colour', (name) => {
    const colorsOf = (file: string) => open(file).parts.map(({ id, color }) => ({ id, color }));
    const card = colorsOf(`${name}-card.brain`);
    expect(card.length).toBeGreaterThan(40);
    expect(card).toEqual(colorsOf(`${name}.brain`));
  });

  it('has files for the atlases it knows and none for a newer one', () => {
    const { full = '', preview = '', card = '', cells = {} } = atlasFilesOf(MOUSE_ATLAS) ?? {};
    for (const file of [full, preview, card, ...Object.values(cells)]) {
      expect(read(file).byteLength).toBeGreaterThan(0);
    }
    expect(atlasFilesOf('another-atlas')).toBeNull();
    expect(atlasFilesOf()).toBeNull();
  });

  it("puts the parts under the species' own root region", () => {
    const brain = open('xenopus-laevis.brain');
    const tree = toStoredTree(ROOT, brain);
    expect(tree.id).toBe('root');
    expect(tree.children.map(({ name }) => name)).toContain('Optic tectum');
    expect(measuresOf(brain).size).toBe(tree.children.length);
  });
});
