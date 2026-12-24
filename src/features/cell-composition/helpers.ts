import type { ICellCompositionRoot } from '@/api/entitycore/types/entities/cell-composition';

/** Neurons per cubic millimetre of each region the composition lists. */
export function neuronDensities({ hasPart }: ICellCompositionRoot): Map<string, number> {
  return new Map(
    Object.entries(hasPart).map(([regionId, region]) => [
      regionId,
      Object.values(region.hasPart)
        .flatMap((mType) => Object.values(mType.hasPart))
        .reduce((total, { composition }) => total + (composition?.neuron?.density ?? 0), 0),
    ])
  );
}
