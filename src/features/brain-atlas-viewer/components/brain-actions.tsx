'use client';

import {
  RiBox3Line,
  RiCameraLine,
  RiCheckLine,
  RiFocus3Line,
  RiLoopRightLine,
} from '@remixicon/react';
import { useEffect, useState } from 'react';

import { GlassMenuPanel } from '@/features/brain-atlas-viewer/components/glass-menu';
import { BRAIN_ANGLES, BrainAngle, GLASS_PANEL } from '@/features/brain-atlas-viewer/constants';
import { useBrainBackground } from '@/features/brain-atlas-viewer/hooks/use-brain-background';
import { CANVAS_DARK, CANVAS_LIGHT } from '@/features/scan-config/components/color-by/contrast';
import { downloadCircuitImage } from '@/features/scan-config/components/shared/3d-viewer';
import { Button } from '@/ui/molecules/button';
import { Popover, PopoverTrigger } from '@/ui/molecules/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ui/molecules/tooltip';
import { cn } from '@/utils/css-class';

import type { ComponentProps } from 'react';
import type { TBrainActions } from '@/features/brain-atlas-viewer/types';

const SAVED_FOR_MS = 1600;

const ACTION =
  'text-(--brain-ink) hover:bg-(--brain-ink)/10 focus-visible:ring-(--brain-accent)/50 aria-pressed:bg-(--brain-ink)/15 aria-expanded:bg-(--brain-ink)/15';

function Action({ label, children, ...props }: { label: string } & ComponentProps<typeof Button>) {
  const { settings: background } = useBrainBackground();
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          rounded
          variant="icon"
          size="sm"
          aria-label={label}
          className={ACTION}
          {...props}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent
        side="left"
        sideOffset={10}
        showArrow={false}
        className={cn(
          background.surface,
          'z-[10000] border border-(--brain-ink)/15 bg-(--brain-pane) text-(--brain-ink) shadow-md'
        )}
      >
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

/** The camera's actions: recenter, save a picture, look from a side, keep turning. */
export function BrainActions({
  actions: { recenter, lookFrom, capture, isSpinning, setSpinning },
  pictureName,
  className,
}: {
  actions: TBrainActions;
  pictureName: string;
  className?: string;
}) {
  const [isSaved, setIsSaved] = useState(false);
  useEffect(() => {
    if (!isSaved) return;
    const timer = setTimeout(() => setIsSaved(false), SAVED_FOR_MS);
    return () => clearTimeout(timer);
  }, [isSaved]);

  const save = () => {
    const picture = capture();
    if (!picture) return;
    downloadCircuitImage(picture.image, pictureName, picture.isDark ? CANVAS_DARK : CANVAS_LIGHT);
    setIsSaved(true);
  };

  return (
    <div
      role="toolbar"
      aria-label="3D view"
      aria-orientation="vertical"
      data-testid="brain-actions"
      className={cn(
        GLASS_PANEL,
        'flex flex-col gap-1 rounded-full bg-(--brain-pane)/60 p-1',
        className
      )}
    >
      <Action label="Recenter" data-testid="atlas-reset-camera-button" onClick={recenter}>
        <RiFocus3Line />
      </Action>
      <Action
        label={isSaved ? 'Image saved' : 'Capture image'}
        data-testid="brain-capture"
        onClick={save}
      >
        {isSaved ? <RiCheckLine /> : <RiCameraLine />}
      </Action>
      <Popover>
        <PopoverTrigger asChild>
          <Action label="Views" data-testid="brain-angles">
            <RiBox3Line />
          </Action>
        </PopoverTrigger>
        <GlassMenuPanel side="left" align="center" sideOffset={12} className="w-auto p-1.5">
          <div className="flex gap-1">
            {Object.values(BrainAngle).map((angle) => (
              <Button
                key={angle}
                type="button"
                variant="icon"
                size="sm"
                rounded
                data-testid={`brain-angle-${angle}`}
                onClick={() => lookFrom(angle)}
                className={cn(ACTION, 'size-auto! px-3')}
              >
                {BRAIN_ANGLES[angle].name}
              </Button>
            ))}
          </div>
        </GlassMenuPanel>
      </Popover>
      <Action
        label={isSpinning ? 'Stop rotating' : 'Rotate'}
        aria-pressed={isSpinning}
        data-testid="brain-spin"
        onClick={() => setSpinning(!isSpinning)}
      >
        <RiLoopRightLine />
      </Action>
    </div>
  );
}
