'use client';

import { RiFootprintLine, RiPushpinFill, RiPushpinLine } from '@remixicon/react';
import { useAtom } from 'jotai';
import { usePathname } from 'next/navigation';
import { useState } from 'react';

import { HOME_PAGE } from '@/features/learn/walkthroughs/constants';
import { WALKTHROUGHS } from '@/features/learn/walkthroughs/content';
import { plainFirstLine, walkthroughSections } from '@/features/learn/walkthroughs/helpers';
import { pinnedWalkthroughAtom } from '@/features/learn/walkthroughs/pinned';
import { Breakpoint, useDefaultBreakpoint } from '@/ui/hooks/create-break-point';
import { Button } from '@/ui/molecules/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/ui/molecules/popover';
import { cn } from '@/utils/css-class';
import { getActiveSection } from '@/utils/get-section';

import type { TWalkthrough } from '@/features/learn/walkthroughs/types';

const HEADING =
  'text-neutral-4 px-[6px] text-[11px] leading-[15px] font-bold tracking-[0.08em] uppercase';

function Row({
  walkthrough,
  pinned,
  onOpen,
  onPin,
}: {
  walkthrough: TWalkthrough;
  pinned: boolean;
  onOpen: () => void;
  onPin: () => void;
}) {
  const { title, description } = walkthrough.spec;
  const pinLabel = pinned ? 'Unpin' : 'Pin to the side';
  return (
    <li className="relative">
      <Button
        variant="icon"
        data-testid={`walkthroughs-menu-open-${walkthrough.id}`}
        title={`Open ${title} over the page`}
        onClick={onOpen}
        className={cn(
          'h-auto w-full justify-start gap-[12px] rounded-[12px] p-[8px] pr-[46px] text-left font-normal whitespace-normal transition-colors',
          pinned ? 'bg-primary-0' : 'hover:bg-primary-0'
        )}
      >
        {/* biome-ignore lint/performance/noImgElement: a small static thumbnail */}
        <img
          src={walkthrough.images[0]}
          alt=""
          className="h-[50px] w-[80px] shrink-0 rounded-[8px] object-cover object-left-top shadow-[inset_0_0_0_1px_var(--color-neutral-1)]"
        />
        <span className="flex min-w-0 flex-1 flex-col gap-[2px]">
          <span className="text-primary-9 text-[14px] leading-[18px] font-semibold">{title}</span>
          {description && (
            <span className="text-neutral-4 line-clamp-2 text-[12px] leading-[16px]">
              {plainFirstLine(description)}
            </span>
          )}
        </span>
      </Button>
      <Button
        variant="ghost"
        data-testid={`walkthroughs-menu-pin-${walkthrough.id}`}
        aria-label={`${pinLabel}: ${title}`}
        aria-pressed={pinned}
        title={pinLabel}
        onClick={onPin}
        className="text-primary-8 hover:bg-primary-9 absolute top-1/2 right-[8px] size-[32px] -translate-y-1/2 rounded-full p-0 hover:text-white has-[>svg]:p-0"
      >
        {pinned ? (
          <RiPushpinFill className="size-[17px]" />
        ) : (
          <RiPushpinLine className="size-[17px]" />
        )}
      </Button>
    </li>
  );
}

export function WalkthroughsMenu() {
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useAtom(pinnedWalkthroughAtom);
  const breakpoint = useDefaultBreakpoint();
  const section = getActiveSection(usePathname() ?? '') || HOME_PAGE;
  if (WALKTHROUGHS.length === 0) return null;

  const here = (w: TWalkthrough) => walkthroughSections(w.spec).includes(section);
  const recommended = WALKTHROUGHS.filter(here);
  const others = WALKTHROUGHS.filter((w) => !here(w));

  const show = (walkthrough: TWalkthrough) => {
    setPinned((current) =>
      current?.id === walkthrough.id
        ? { ...current, open: true }
        : { id: walkthrough.id, at: 0, open: true, width: current?.width }
    );
    setOpen(false);
  };
  const rows = (walkthroughs: TWalkthrough[]) => (
    <ul className="flex flex-col gap-[4px]">
      {walkthroughs.map((w) => (
        <Row
          key={w.id}
          walkthrough={w}
          pinned={pinned?.id === w.id}
          onOpen={() => show(w)}
          onPin={() => (pinned?.id === w.id ? setPinned(null) : show(w))}
        />
      ))}
    </ul>
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          data-testid="walkthroughs-menu"
          aria-label="Walkthroughs"
          title="Walkthroughs"
          className={cn(
            'rounded-full border-[1.5px] p-0 transition-all active:scale-95 has-[>svg]:p-0',
            breakpoint === Breakpoint.Xl ? 'size-12' : 'size-10',
            open
              ? 'border-primary-9 bg-primary-9 hover:bg-primary-9 text-white hover:text-white'
              : 'text-primary-9 border-primary-9/30 hover:border-primary-9 hover:bg-primary-0 bg-white'
          )}
        >
          <RiFootprintLine className="size-[19px]" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={10}
        data-testid="walkthroughs-menu-list"
        className="border-neutral-2 flex max-h-[min(70vh,520px)] w-[380px] max-w-[calc(100vw-16px)] flex-col rounded-[18px] bg-white p-0 shadow-[0_24px_60px_-12px_color-mix(in_srgb,var(--color-primary-9)_35%,transparent)]"
      >
        <h2 className="text-primary-9 shrink-0 px-[18px] pt-[14px] pb-[8px] text-[16px] leading-[21px] font-bold">
          Walkthroughs
        </h2>
        <div className="secondary-scrollbar flex min-h-0 flex-col gap-[8px] overflow-y-auto px-[12px] pb-[12px]">
          {recommended.length > 0 && (
            <>
              <h3 className={HEADING}>Recommended for this page</h3>
              {rows(recommended)}
            </>
          )}
          {others.length > 0 && (
            <>
              {recommended.length > 0 && <h3 className={cn(HEADING, 'mt-[6px]')}>All others</h3>}
              {rows(others)}
            </>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
