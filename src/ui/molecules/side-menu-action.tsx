'use client';

import Link from 'next/link';

import { type TViewVariant, ViewVariant } from '@/constants';
import { WorkflowBlockedActionTooltip } from '@/ui/segments/workflows/elements/workflow-blocked-action-tooltip';
import { cn } from '@/utils/css-class';

import { Button } from './button';

import type { ComponentProps, ReactNode } from 'react';

/** the button's other attributes (aria, handlers), passed through to it */
type TButtonPassThrough = Omit<
  ComponentProps<'button'>,
  'children' | 'className' | 'disabled' | 'onClick' | 'type'
>;

export const ActionKind = {
  Button: 'button',
  Link: 'link',
} as const;

const DARK_BADGE_CLASS = 'border-white/40 group-hover:bg-white/10 group-hover:text-white';

type Props = {
  children: ReactNode;
  icon: ReactNode;
  variant?: TViewVariant;
  /** renders the action with the destructive (red) color used for delete actions */
  destructive?: boolean;
  /** renders the action with the prominent (green) color used to invite starting a workflow */
  prominent?: boolean;
  /** a smaller pill sized to its label, icon first, for actions placed inline rather than in the side menu */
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
    kind: _kind,
    onClick: _onClick,
    href: _href,
    ...buttonProps
  } = props;
  const className = cn(
    // whitespace-normal overrides the Button's whitespace-nowrap, so a long label wraps
    'group border flex w-full items-center justify-between gap-3 pl-4 pr-2! py-1! rounded-full whitespace-normal',
    // h-auto overrides the Button size's fixed h-10/xl:h-12, so a wrapped label can grow the pill
    'h-auto min-h-10 gap-1.5 text-md py-3 px-4 has-[>svg]:px-3 xl:h-auto xl:min-h-12 xl:py-3 xl:px-6 xl:text-lg xl:has-[>svg]:px-4',
    compact && 'w-auto min-h-7 gap-2 py-0.5! pl-0.5! pr-3! text-sm! whitespace-nowrap xl:min-h-8',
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
      // same gradient as LAUNCH_GREEN in scan-config/components/shared/box-class.ts
      'bg-[linear-gradient(94.93deg,#389E0D_18.84%,#143805_116.7%)] border-white/20 text-white hover:text-white! hover:shadow-xs hover:brightness-110 active:brightness-90'
  );

  const iconBadge = (
    <div
      className={cn(
        'ml-auto flex size-7! min-h-7! min-w-7! shrink-0 p-0.5 items-center justify-center rounded-full border',
        compact && 'ml-0 size-6! min-h-6! min-w-6! p-1 text-xs',
        !destructive &&
          !prominent &&
          !disabled && {
            [DARK_BADGE_CLASS]: variant === ViewVariant.Default && !compact,
            'border-white bg-white text-primary-9': variant === ViewVariant.Default && compact,
            'group-hover:text-primary-7! group-hover:shadow-sm border-gray-100 group-active:text-white!':
              variant === ViewVariant.Light,
          },
        disabled && 'border-gray-200! text-gray-400!',
        (destructive || prominent) && !disabled && DARK_BADGE_CLASS
      )}
    >
      {icon}
    </div>
  );

  const content = (
    <>
      {compact && iconBadge}
      {/* py-1 gives a wrapped label the room a one-line label gets from the taller icon */}
      <div className="min-w-0 flex-1 wrap-break-word py-1">{children}</div>
      {!compact && iconBadge}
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
      {...buttonProps}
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
