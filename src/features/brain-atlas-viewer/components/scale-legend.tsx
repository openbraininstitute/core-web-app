import {
  METRICS,
  NO_VALUE_COLOR,
  RegionMetric,
  SCALE_COLORS,
} from '@/features/brain-atlas-viewer/constants';
import { formatRegionValue } from '@/features/brain-atlas-viewer/helpers';

import type { IColorScale, TRegionMetric } from '@/features/brain-atlas-viewer/types';

export function ScaleLegend({ metric, scale }: { metric: TRegionMetric; scale: IColorScale }) {
  if (metric === RegionMetric.None) return null;
  const { about, isLog } = METRICS[metric];
  return (
    <figure
      data-testid="brain-scale-legend"
      className="pointer-events-none w-60 rounded-2xl bg-(--brain-pane)/80 px-3.5 py-2.5 text-(--brain-ink) backdrop-blur-md"
    >
      <figcaption className="text-xs font-medium">
        {about}
        {isLog && <span className="text-(--brain-ink)/60"> (log scale)</span>}
      </figcaption>
      <div
        aria-hidden
        className="mt-2 h-2 rounded-full"
        style={{ background: `linear-gradient(to right, ${SCALE_COLORS.join(',')})` }}
      />
      <div className="mt-1 flex justify-between text-xs text-(--brain-ink)/80 tabular-nums">
        <span>≤ {formatRegionValue(metric, scale.low)}</span>
        <span>≥ {formatRegionValue(metric, scale.high)}</span>
      </div>
      <div className="mt-1.5 flex items-center gap-1.5 text-xs text-(--brain-ink)/60">
        <span className="size-2 rounded-full" style={{ backgroundColor: NO_VALUE_COLOR }} />
        No value
      </div>
    </figure>
  );
}
