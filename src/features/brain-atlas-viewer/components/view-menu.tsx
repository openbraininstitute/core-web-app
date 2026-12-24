'use client';

import { useAtom } from 'jotai';

import { regionMetricAtom } from '@/features/brain-atlas-viewer/atoms';
import {
  GlassMenu,
  GlassMenuChoice,
  GlassMenuGroup,
} from '@/features/brain-atlas-viewer/components/glass-menu';
import { BrainLook, LOOKS, METRICS } from '@/features/brain-atlas-viewer/constants';
import { useBrainLook } from '@/features/brain-atlas-viewer/hooks/use-brain-look';

import type { TBrainLook, TRegionMetric } from '@/features/brain-atlas-viewer/types';

const SWATCHES: Record<TBrainLook, string> = {
  [BrainLook.Calm]: 'linear-gradient(135deg,#a9d3ee,#3a84db 55%,#174a86)',
  [BrainLook.Atlas]: 'linear-gradient(135deg,#1f9d5a,#0e5f6b)',
  [BrainLook.Tissue]: 'linear-gradient(135deg,#f3b9aa,#b86a5e)',
  [BrainLook.Grayscale]: 'linear-gradient(135deg,#e6e8ec,#5c626c)',
  [BrainLook.Glass]: 'radial-gradient(circle at 50% 50%,#04122e 45%,#7fe3ff 100%)',
  [BrainLook.Print]: 'linear-gradient(135deg,#ffffff 0 50%,#0050b3 50%)',
};

/** Chooses how the brain looks and what its colours tell. */
export function ViewMenu({ metrics }: { metrics: TRegionMetric[] }) {
  const { name: look, choose: chooseLook } = useBrainLook();
  const [metric, setMetric] = useAtom(regionMetricAtom);

  return (
    <GlassMenu
      label={`View: ${LOOKS[look].name}`}
      name={LOOKS[look].name}
      swatch={SWATCHES[look]}
      testId="brain-view-menu"
      labelClassName="@2xl/brain:inline"
    >
      <GlassMenuGroup id="brain-look-title" title="Style">
        {Object.values(BrainLook).map((one) => (
          <GlassMenuChoice
            key={one}
            name={LOOKS[one].name}
            about={LOOKS[one].about}
            swatch={SWATCHES[one]}
            isChosen={one === look}
            testId={`brain-look-${one}`}
            onChoose={() => chooseLook(one)}
          />
        ))}
      </GlassMenuGroup>
      {metrics.length > 1 && (
        <GlassMenuGroup
          id="brain-metric-title"
          title="Colour by"
          className="mt-2 border-t border-(--brain-ink)/15 pt-1"
        >
          {metrics.map((one) => (
            <GlassMenuChoice
              key={one}
              name={METRICS[one].name}
              about={METRICS[one].about}
              isChosen={one === metric}
              testId={`brain-metric-${one}`}
              onChoose={() => setMetric(one)}
            />
          ))}
        </GlassMenuGroup>
      )}
    </GlassMenu>
  );
}
