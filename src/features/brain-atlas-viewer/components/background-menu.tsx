'use client';

import {
  GlassMenu,
  GlassMenuChoice,
  GlassMenuGroup,
} from '@/features/brain-atlas-viewer/components/glass-menu';
import { BACKGROUNDS, BrainBackground } from '@/features/brain-atlas-viewer/constants';
import { useBrainBackground } from '@/features/brain-atlas-viewer/hooks/use-brain-background';

import type { TBrainBackground } from '@/features/brain-atlas-viewer/types';

const SWATCHES: Record<TBrainBackground, string> = {
  [BrainBackground.Glass]: 'linear-gradient(135deg,#ffffff,#dfe7f1)',
  [BrainBackground.Blue]: 'linear-gradient(135deg,#0050b3,#002766)',
  [BrainBackground.Black]: 'linear-gradient(135deg,#33363b,#0b0c0e)',
};

/** Chooses what lies behind the brain. */
export function BackgroundMenu() {
  const { name, choose } = useBrainBackground();
  return (
    <GlassMenu
      label={`Background: ${BACKGROUNDS[name].name}`}
      name="Background"
      swatch={SWATCHES[name]}
      testId="brain-background-menu"
      labelClassName="@4xl/brain:inline"
      className="w-64"
    >
      <GlassMenuGroup id="brain-background-title" title="Background">
        {Object.values(BrainBackground).map((one) => (
          <GlassMenuChoice
            key={one}
            name={BACKGROUNDS[one].name}
            about={BACKGROUNDS[one].about}
            swatch={SWATCHES[one]}
            isChosen={one === name}
            testId={`brain-background-${one}`}
            onChoose={() => choose(one)}
          />
        ))}
      </GlassMenuGroup>
    </GlassMenu>
  );
}
