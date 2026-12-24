'use client';

import { CheckOutlined, DownOutlined } from '@ant-design/icons';
import { useAtom } from 'jotai';

import { brainLookAtom, regionMetricAtom } from '@/features/brain-atlas-viewer/atoms';
import { BrainLook, LOOKS, METRICS } from '@/features/brain-atlas-viewer/constants';
import { Button } from '@/ui/molecules/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/ui/molecules/popover';
import { cn } from '@/utils/css-class';

import type { TBrainLook, TRegionMetric } from '@/features/brain-atlas-viewer/types';

const SWATCHES: Record<TBrainLook, string> = {
  [BrainLook.Atlas]: 'linear-gradient(135deg,#1f9d5a 0 34%,#ffe14d 34% 67%,#ff6a8a 67%)',
  [BrainLook.Tissue]: 'linear-gradient(135deg,#f3b9aa,#b86a5e)',
  [BrainLook.Grayscale]: 'linear-gradient(135deg,#e6e8ec,#5c626c)',
  [BrainLook.Glass]: 'radial-gradient(circle at 50% 50%,#04122e 45%,#7fe3ff 100%)',
  [BrainLook.Print]: 'linear-gradient(135deg,#ffffff 0 50%,#2f9e63 50%)',
};

function Choice({
  name,
  about,
  swatch,
  isChosen,
  testId,
  onChoose,
}: {
  name: string;
  about: string;
  swatch?: string;
  isChosen: boolean;
  testId: string;
  onChoose: () => void;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      role="radio"
      aria-checked={isChosen}
      data-testid={testId}
      onClick={onChoose}
      className={cn(
        'h-auto w-full justify-start gap-3 rounded-xl px-2.5 py-2 text-left whitespace-normal',
        'focus-visible:ring-primary-6/40',
        isChosen && 'bg-primary-0'
      )}
    >
      {swatch && (
        <span
          aria-hidden
          className="size-8 shrink-0 rounded-full border border-neutral-2"
          style={{ background: swatch }}
        />
      )}
      <span className="flex min-w-0 grow flex-col">
        <span className="text-primary-9 text-sm font-semibold">{name}</span>
        <span className="text-neutral-4 text-xs font-normal">{about}</span>
      </span>
      {isChosen && <CheckOutlined className="text-primary-8" />}
    </Button>
  );
}

/** Chooses how the brain looks and what its colours tell. */
export function ViewMenu({ metrics }: { metrics: TRegionMetric[] }) {
  const [look, setLook] = useAtom(brainLookAtom);
  const [metric, setMetric] = useAtom(regionMetricAtom);
  const shown = LOOKS[look] ? look : BrainLook.Atlas;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          rounded
          variant="icon"
          data-testid="brain-view-menu"
          aria-label={`View: ${LOOKS[shown].name}`}
          className="h-10 border border-white/20 bg-primary-10/80 px-2.5 text-white backdrop-blur-md hover:border-white/40 focus-visible:border-primary-3 focus-visible:ring-primary-3/40"
        >
          <span
            aria-hidden
            className="size-5 rounded-full border border-white/40"
            style={{ background: SWATCHES[shown] }}
          />
          <span className="hidden @2xl/brain:inline">{LOOKS[shown].name}</span>
          <DownOutlined className="text-xs" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        className="z-[10000] max-h-(--radix-popover-content-available-height) w-80 overflow-y-auto rounded-2xl border-neutral-2 bg-white p-2 shadow-xl transition-[opacity,scale] duration-150 ease-out starting:scale-[0.97] starting:opacity-0"
      >
        <div role="radiogroup" aria-labelledby="brain-look-title">
          <p
            id="brain-look-title"
            className="text-neutral-4 px-2.5 pt-1.5 pb-1 text-xs font-semibold"
          >
            Style
          </p>
          {Object.values(BrainLook).map((one) => (
            <Choice
              key={one}
              name={LOOKS[one].name}
              about={LOOKS[one].about}
              swatch={SWATCHES[one]}
              isChosen={one === shown}
              testId={`brain-look-${one}`}
              onChoose={() => setLook(one)}
            />
          ))}
        </div>
        {metrics.length > 1 && (
          <div
            role="radiogroup"
            aria-labelledby="brain-metric-title"
            className="mt-2 border-t border-neutral-2 pt-1"
          >
            <p
              id="brain-metric-title"
              className="text-neutral-4 px-2.5 pt-1.5 pb-1 text-xs font-semibold"
            >
              Colour by
            </p>
            {metrics.map((one) => (
              <Choice
                key={one}
                name={METRICS[one].name}
                about={METRICS[one].about}
                isChosen={one === metric}
                testId={`brain-metric-${one}`}
                onChoose={() => setMetric(one)}
              />
            ))}
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
