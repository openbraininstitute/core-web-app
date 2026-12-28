'use client';

import {
  RiCameraLine,
  RiCheckLine,
  RiFocus3Line,
  RiFullscreenExitLine,
  RiFullscreenLine,
  RiLoopRightLine,
  RiMoreLine,
  RiPauseLine,
} from '@remixicon/react';
import { type ComponentType, useEffect, useState } from 'react';

import {
  FrontViewIcon,
  SideViewIcon,
  TopViewIcon,
} from '@/features/brain-atlas-viewer/components/angle-icons';
import { MENU_TRIGGER } from '@/features/brain-atlas-viewer/components/glass-menu';
import { BRAIN_ANGLES, BrainAngle, GLASS_PANEL } from '@/features/brain-atlas-viewer/constants';
import { useBrainBackground } from '@/features/brain-atlas-viewer/hooks/use-brain-background';
import { CANVAS_DARK, CANVAS_LIGHT } from '@/features/scan-config/components/color-by/contrast';
import { downloadCircuitImage } from '@/features/scan-config/components/shared/3d-viewer';
import { Button } from '@/ui/molecules/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/ui/molecules/dropdown-menu';
import { cn } from '@/utils/css-class';

import type { TBrainActions, TBrainAngle } from '@/features/brain-atlas-viewer/types';

const SAVED_FOR_MS = 1600;

type TActionIcon = ComponentType<{ className?: string }>;

const ANGLE_ICONS: Record<TBrainAngle, TActionIcon> = {
  [BrainAngle.Front]: FrontViewIcon,
  [BrainAngle.Side]: SideViewIcon,
  [BrainAngle.Top]: TopViewIcon,
};

function Action({
  title,
  icon: Icon,
  testId,
  onChoose,
}: {
  title: string;
  icon: TActionIcon;
  testId: string;
  onChoose: () => void;
}) {
  return (
    <DropdownMenuItem
      data-testid={testId}
      onSelect={onChoose}
      className="cursor-pointer gap-3 rounded-xl px-2.5 py-2 text-sm font-semibold text-(--brain-ink) focus:bg-(--brain-ink)/10 focus:text-(--brain-ink)"
    >
      <Icon className="size-5 text-(--brain-ink)" />
      {title}
    </DropdownMenuItem>
  );
}

export function BrainActions({
  actions: { recenter, lookFrom, capture, isSpinning, setSpinning },
  pictureName,
  isFullScreen,
  onFullScreenToggle,
}: {
  actions: TBrainActions;
  pictureName: string;
  isFullScreen: boolean;
  onFullScreenToggle: () => void;
}) {
  const { settings: background } = useBrainBackground();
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
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          rounded
          variant="icon"
          data-testid="brain-actions"
          aria-label={isSaved ? 'Image saved' : 'Actions'}
          className={cn(MENU_TRIGGER, 'w-12.5 px-0')}
        >
          {isSaved ? <RiCheckLine className="size-5" /> : <RiMoreLine className="size-5" />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className={cn(
          background.surface,
          GLASS_PANEL,
          'z-[10000] w-52 bg-(--brain-pane)/45 p-2 text-(--brain-ink) transition-[opacity,scale] duration-150 ease-out starting:scale-[0.97] starting:opacity-0'
        )}
      >
        <Action
          title={isFullScreen ? 'Exit full screen' : 'Full screen'}
          icon={isFullScreen ? RiFullscreenExitLine : RiFullscreenLine}
          testId="atlas-full-screen"
          onChoose={onFullScreenToggle}
        />
        <Action
          title="Recenter"
          icon={RiFocus3Line}
          testId="atlas-reset-camera-button"
          onChoose={recenter}
        />
        <Action title="Capture image" icon={RiCameraLine} testId="brain-capture" onChoose={save} />
        <Action
          title={isSpinning ? 'Stop rotating' : 'Rotate'}
          icon={isSpinning ? RiPauseLine : RiLoopRightLine}
          testId="brain-spin"
          onChoose={() => setSpinning(!isSpinning)}
        />
        <DropdownMenuSeparator className="mx-2.5 my-1.5 h-px bg-(--brain-ink)/15" />
        {Object.values(BrainAngle).map((angle) => (
          <Action
            key={angle}
            title={`${BRAIN_ANGLES[angle].name} view`}
            icon={ANGLE_ICONS[angle]}
            testId={`brain-angle-${angle}`}
            onChoose={() => lookFrom(angle)}
          />
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
