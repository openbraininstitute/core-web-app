import { match } from 'ts-pattern';

import { cn } from '@/utils/css-class';

import type { IUploadProgress } from '@/features/logbook/types';

const ARC =
  'fill-none [stroke-width:3] [stroke-linecap:round] motion-safe:transition-[stroke-dashoffset,stroke] motion-safe:duration-300 motion-safe:ease-out';

const MARK = 'fill-none [stroke-width:2.5] [stroke-linecap:round] [stroke-linejoin:round]';

/**
 * Upload progress as a ring: the arc grows from 0 to 100 with the percent in the middle,
 * turns into a green check at 100, and a red cross when the upload failed.
 */
export function ProgressRing({
  progress,
  label,
  className,
}: {
  readonly progress: IUploadProgress;
  readonly label: string;
  readonly className?: string;
}) {
  const percent = Math.min(100, Math.max(0, Math.round(progress.percent)));
  const state = match({ failed: progress.failed, percent })
    .with({ failed: true }, () => ({
      arc: 'stroke-destructive',
      center: <path className={cn(MARK, 'stroke-destructive')} d="M14 14l8 8M22 14l-8 8" />,
      text: 'failed',
    }))
    .with({ percent: 100 }, () => ({
      arc: 'stroke-green-main',
      center: <path className={cn(MARK, 'stroke-green-main')} d="m12.5 18.5 3.75 3.75 7.25-8" />,
      text: 'done',
    }))
    .otherwise(() => ({
      arc: 'stroke-primary-6',
      center: (
        <text
          x="18"
          y="18.5"
          textAnchor="middle"
          dominantBaseline="central"
          className="fill-primary-9 text-[9.5px] font-bold tabular-nums"
        >
          {percent}
          <tspan className="text-[6.5px]">%</tspan>
        </text>
      ),
      text: `${percent}%`,
    }));

  return (
    <span
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-valuetext={state.text}
      className={cn('inline-grid size-9 flex-none', className)}
    >
      <svg viewBox="0 0 36 36" className="size-full" aria-hidden="true">
        <circle cx="18" cy="18" r="15" className="fill-none stroke-neutral-2/60 [stroke-width:3]" />
        <circle
          cx="18"
          cy="18"
          r="15"
          pathLength={100}
          strokeDasharray={100}
          strokeDashoffset={progress.failed ? 0 : 100 - percent}
          transform="rotate(-90 18 18)"
          className={cn(ARC, state.arc)}
        />
        {state.center}
      </svg>
    </span>
  );
}
