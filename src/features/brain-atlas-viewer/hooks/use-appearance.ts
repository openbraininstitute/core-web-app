import { useAtomValue } from 'jotai';
import { useMemo } from 'react';
import { match } from 'ts-pattern';

import { regionMetricAtom } from '@/features/brain-atlas-viewer/atoms';
import {
  BrainLook,
  DEFAULT_BRAIN_LOOK,
  LOOKS,
  METRICS,
  RegionMetric,
} from '@/features/brain-atlas-viewer/constants';
import { colorScale } from '@/features/brain-atlas-viewer/helpers';
import { useBrainBackground } from '@/features/brain-atlas-viewer/hooks/use-brain-background';
import { useBrainLook } from '@/features/brain-atlas-viewer/hooks/use-brain-look';

import type {
  IAppearance,
  IRegionValues,
  TRegionMetric,
} from '@/features/brain-atlas-viewer/types';

const valuesOf = (values: IRegionValues | null, metric: TRegionMetric) =>
  match(metric)
    .with(RegionMetric.None, () => null)
    .with(RegionMetric.Volume, () => values?.shares ?? null)
    .with(RegionMetric.Density, () => values?.densities ?? null)
    .exhaustive();

/** How the brain is drawn now, and the metrics this atlas has values for. */
export function useAppearance(values: IRegionValues | null, isInWorld: boolean) {
  const { name: chosenLook } = useBrainLook();
  const look = isInWorld && chosenLook === BrainLook.Print ? DEFAULT_BRAIN_LOOK : chosenLook;
  const metric = useAtomValue(regionMetricAtom);
  const { settings: background } = useBrainBackground();

  const shown = valuesOf(values, metric);
  const scale = useMemo(() => shown && colorScale(shown, METRICS[metric].isLog), [shown, metric]);

  const appearance = useMemo<IAppearance>(
    () => ({
      look: LOOKS[look],
      background,
      colors: scale?.colors ?? null,
    }),
    [look, background, scale]
  );

  const metrics = useMemo(
    () =>
      Object.values(RegionMetric).filter(
        (one) => one === RegionMetric.None || (valuesOf(values, one)?.size ?? 0) > 1
      ),
    [values]
  );

  return { appearance, metrics, metric, scale, shown };
}
