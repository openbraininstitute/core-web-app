import { CheckOutlined, DownOutlined } from '@ant-design/icons';

import { GLASS_PANEL } from '@/features/brain-atlas-viewer/constants';
import { useBrainBackground } from '@/features/brain-atlas-viewer/hooks/use-brain-background';
import { Button } from '@/ui/molecules/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/ui/molecules/popover';
import { cn } from '@/utils/css-class';

import type { ComponentProps, ReactNode } from 'react';

/** The frosted glass a dropdown opens, on the brain's own background. */
export function GlassMenuPanel({
  className,
  sideOffset = 8,
  ...props
}: ComponentProps<typeof PopoverContent>) {
  const { settings: background } = useBrainBackground();
  return (
    <PopoverContent
      sideOffset={sideOffset}
      className={cn(
        background.surface,
        GLASS_PANEL,
        'z-[10000] max-h-(--radix-popover-content-available-height) w-80 overflow-y-auto bg-(--brain-pane)/45 p-2 transition-[opacity,scale] duration-150 ease-out starting:scale-[0.97] starting:opacity-0',
        className
      )}
      {...props}
    />
  );
}

/** A dropdown of frosted glass that lies on the brain's own background. */
export function GlassMenu({
  label,
  name,
  swatch,
  testId,
  labelClassName,
  className,
  children,
}: {
  label: string;
  name: string;
  swatch: string;
  testId: string;
  labelClassName: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          rounded
          variant="icon"
          data-testid={testId}
          aria-label={label}
          className="h-10 border border-(--brain-ink)/20 bg-(--brain-pane)/80 px-2.5 text-(--brain-ink) backdrop-blur-md hover:border-(--brain-ink)/40 focus-visible:border-(--brain-accent) focus-visible:ring-(--brain-accent)/40"
        >
          <span
            aria-hidden
            className="size-5 rounded-full border border-(--brain-ink)/30"
            style={{ background: swatch }}
          />
          <span className={cn('hidden', labelClassName)}>{name}</span>
          <DownOutlined className="text-xs" />
        </Button>
      </PopoverTrigger>
      <GlassMenuPanel align="end" className={className}>
        {children}
      </GlassMenuPanel>
    </Popover>
  );
}

export function GlassMenuGroup({
  id,
  title,
  className,
  children,
}: {
  id: string;
  title: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div role="radiogroup" aria-labelledby={id} className={className}>
      <p id={id} className="px-2.5 pt-1.5 pb-1 text-xs font-semibold text-(--brain-ink)/75">
        {title}
      </p>
      {children}
    </div>
  );
}

export function GlassMenuChoice({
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
        'hover:bg-(--brain-ink)/8 focus-visible:ring-(--brain-accent)/40',
        isChosen && 'bg-(--brain-ink)/12 hover:bg-(--brain-ink)/12'
      )}
    >
      {swatch && (
        <span
          aria-hidden
          className="size-8 shrink-0 rounded-full border border-(--brain-ink)/20"
          style={{ background: swatch }}
        />
      )}
      <span className="flex min-w-0 grow flex-col">
        <span className="text-sm font-semibold text-(--brain-ink)">{name}</span>
        <span className="text-xs font-normal text-(--brain-ink)/75">{about}</span>
      </span>
      {isChosen && <CheckOutlined className="text-(--brain-ink)" />}
    </Button>
  );
}
