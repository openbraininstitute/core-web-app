'use client';

import { omit } from 'es-toolkit';
import Link from 'next/link';

import { type TViewVariant, ViewVariant } from '@/constants';
import { WorkflowBlockedActionTooltip } from '@/ui/segments/workflows/elements/workflow-blocked-action-tooltip';
import { cn } from '@/utils/css-class';

import { Button } from './button';

import type { ComponentProps, ReactNode } from 'react';

/** what a wrapper such as a Radix `Trigger asChild` adds to the button: handlers, aria, ref */
type TButtonPassThrough = Omit<
  ComponentProps<'button'>,
  'children' | 'className' | 'disabled' | 'onClick' | 'type'
>;

const OWN_PROPS = [
  'children',
  'icon',
  'variant',
  'destructive',
  'prominent',
  'compact',
  'disabled',
  'disabledReason',
  'testId',
  'kind',
  'onClick',
  'href',
] as const;

export const ActionKind = {
  Button: 'button',
  Link: 'link',
} as const;

type Props = {
  children: ReactNode;
  icon: ReactNode;
  variant?: TViewVariant;
  /** renders the action with the destructive (red) color used for delete actions */
  destructive?: boolean;
  /** renders the action with the prominent (green) color used to invite starting a workflow */
  prominent?: boolean;
  /** a smaller pill sized to its label, for actions placed inline rather than in the side menu */
  compact?: boolean;
  disabled?: boolean;
  /** shown in a tooltip when {@link disabled} is true */
  disabledReason?: string;
  /** lands on the rendered control, whether it is a button or a link */
  testId?: string;
} & (
  | ({
      kind: typeof ActionKind.Button;
      onClick?: () => void;
      href?: never;
    } & TButtonPassThrough)
  | {
      kind: typeof ActionKind.Link;
      href: string;
      onClick?: never;
    }
);

export function Action(props: Props) {
  const {
    children,
    icon,
    variant = ViewVariant.Light,
    destructive,
    prominent,
    compact,
    disabled,
    disabledReason,
    testId,
  } = props;
  const className = cn(
    // overrides the Button base class's `whitespace-nowrap`, so a long label wraps instead of
    // overflowing past the pill's edge
    'group border flex w-full items-center justify-between gap-3 pl-4 pr-2! py-1! rounded-full whitespace-normal',
    // the Button size variant's `h-10`/`xl:h-12` is a fixed height (a different property than
    // `min-h-*`, so it doesn't get deduped away): override it so the pill can grow for a wrapped
    // two-line label instead of clipping it. Sized to match DetailMenu's Tab pills (40/48px).
    'h-auto min-h-10 gap-1.5 text-md py-3 px-4 has-[>svg]:px-3 xl:h-auto xl:min-h-12 xl:py-3 xl:px-6 xl:text-lg xl:has-[>svg]:px-4',
    compact && 'w-auto min-h-7 gap-2 py-0.5! pl-3! pr-0.5! text-sm! whitespace-nowrap xl:min-h-8',
    !disabled && 'cursor-pointer',
    disabled &&
      'cursor-not-allowed bg-gray-100! text-gray-400! border-gray-200! shadow-none disabled:opacity-100 hover:bg-gray-100! hover:text-gray-400! hover:shadow-none hover:border-gray-200!',
    !destructive &&
      !prominent &&
      !disabled && {
        'border-gray-50 hover:text-primary-7! hover:shadow-xs hover:bg-gray-50  hover:border-gray-100 active:bg-primary-8 active:text-white!':
          variant === ViewVariant.Light,
        'bg-primary-9 text-white hover:text-white! hover:shadow-xs hover:bg-primary-9 border border-gray-50 hover:border-gray-100 active:bg-primary-8 active:text-white!':
          variant === ViewVariant.Default,
      },
    destructive &&
      !disabled &&
      'from-destructive via-destructive/80 to-destructive border-white/20 bg-linear-to-r bg-size-[200%_100%] text-white hover:text-white! hover:shadow-xs',
    prominent &&
      !disabled &&
      // Same green gradient as the campaign generate button (task-launch-button.tsx's LAUNCH_GREEN).
      'bg-[linear-gradient(94.93deg,#389E0D_18.84%,#143805_116.7%)] border-white/20 text-white hover:text-white! hover:shadow-xs hover:brightness-110 active:brightness-90'
  );

  const content = (
    <>
      {/* its own py-1: without it, a wrapped label only gets the icon's extra height as
          breathing room, which a single-line label gets for free since the icon is taller than
          one line of text, but a wrapped label (taller than the icon) doesn't */}
      <div className="min-w-0 flex-1 wrap-break-word py-1">{children}</div>
      <div
        className={cn(
          'ml-auto flex size-7! min-h-7! min-w-7! shrink-0 p-0.5 items-center justify-center rounded-full border',
          compact && 'size-6! min-h-6! min-w-6! p-1 text-xs',
          !destructive &&
            !prominent &&
            !disabled && {
              'border-white/40 group-hover:bg-white/10 group-hover:text-white':
                variant === ViewVariant.Default,
              'group-hover:text-primary-7! group-hover:shadow-sm border-gray-100 group-active:text-white!':
                variant === ViewVariant.Light,
            },
          disabled && 'border-gray-200! text-gray-400!',
          destructive &&
            !disabled &&
            'border-white/40 group-hover:bg-white/10 group-hover:text-white',
          prominent && !disabled && 'border-white/40 group-hover:bg-white/10 group-hover:text-white'
        )}
      >
        {icon}
      </div>
    </>
  );

  const buttonVariant = destructive || prominent ? 'default' : 'outline';
  const renderAsLink = props.kind === ActionKind.Link && !disabled;

  const control = renderAsLink ? (
    <Button
      rounded
      size="responsive"
      type="button"
      variant={buttonVariant}
      className={className}
      data-testid={testId}
      asChild
    >
      <Link href={props.href} className={className}>
        {content}
      </Link>
    </Button>
  ) : (
    <Button
      {...(props.kind === ActionKind.Button ? omit(props, OWN_PROPS) : {})}
      rounded
      type="button"
      variant={buttonVariant}
      onClick={disabled || props.kind === ActionKind.Link ? undefined : props.onClick}
      disabled={disabled}
      className={className}
      data-testid={testId}
    >
      {content}
    </Button>
  );

  return (
    <WorkflowBlockedActionTooltip
      reason={disabled ? disabledReason : undefined}
      fullWidth
      side="top"
      align="start"
    >
      {control}
    </WorkflowBlockedActionTooltip>
  );
}
