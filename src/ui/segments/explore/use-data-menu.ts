import { clamp } from 'es-toolkit';
import { useState } from 'react';

import { useRegionWorld } from '@/features/brain-atlas-viewer/hooks/use-region-world';
import { SHUT_BAR_SIZE } from '@/features/circuit-viewer/pane-resize-handle';

const MenuWidth = { Least: 336, Most: 480 } as const;
const BEFORE_THE_MENU = 24;

/** The menu's width for a drag to `x`, or null once it is dragged under half its least width. */
export function menuWidthAt(x: number): number | null {
  const wanted = x - BEFORE_THE_MENU;
  return wanted < MenuWidth.Least / 2
    ? null
    : clamp(Math.round(wanted), MenuWidth.Least, MenuWidth.Most);
}

/** The data menu, which a region page shuts until it closes or the menu is opened by hand. */
export function useDataMenu({ isAtlasShowing }: { isAtlasShowing: boolean }) {
  const [width, setWidth] = useState<number>(MenuWidth.Least);
  const [widthBefore, setWidthBefore] = useState<number | null>(null);
  const [isShutByHand, setIsShutByHand] = useState(false);
  const [isKeptOpen, setIsKeptOpen] = useState(false);
  const world = useRegionWorld();
  const isRegionOpen = isAtlasShowing && world.isOpen;
  if (isKeptOpen && !isRegionOpen) setIsKeptOpen(false);
  const isShut = isRegionOpen ? !isKeptOpen : isShutByHand;

  const setShut = (shut: boolean) => {
    if (isRegionOpen) setIsKeptOpen(!shut);
    else setIsShutByHand(shut);
  };

  return {
    isShut,
    isDragging: widthBefore !== null,
    columns: `${isShut ? SHUT_BAR_SIZE : width}px 1fr`,
    open: () => setShut(false),
    reset: () => setWidth(MenuWidth.Least),
    onDragChange: (isDragging: boolean) => setWidthBefore(isDragging ? width : null),
    onDrag: (x: number) => {
      const next = menuWidthAt(x);
      setShut(next === null);
      setWidth(next ?? widthBefore ?? width);
    },
  };
}
